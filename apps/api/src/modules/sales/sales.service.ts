import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SalePaymentMethod } from '../../generated/prisma';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import type { TenantContext } from '../organizations/tenant-context';
import {
  AddCartItemDto,
  CheckoutDto,
  CreateCartDto,
  SalesPageDto,
  UpdateCartItemDto,
} from './sales.dto';

const decimal = (value: string) => new Prisma.Decimal(value);
const asMoney = (value: Prisma.Decimal) => value.toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  private async cart(organizationId: string, userId: string, id: string) {
    const cart = await this.prisma.posCart.findFirst({
      where: { id, organizationId, userId },
      include: {
        items: { include: { variant: { include: { product: { include: { baseUnit: true } } } } } },
        location: true,
      },
    });
    if (!cart) throw new NotFoundException('Cart not found');
    return cart;
  }

  async createCart(tenant: TenantContext, userId: string, dto: CreateCartDto) {
    const organizationId = tenant.organizationId;
    const location = await this.prisma.stockLocation.findFirst({
      where: { id: dto.stockLocationId, organizationId, isActive: true },
    });
    if (!location) throw new NotFoundException('Active stock location not found');
    if (dto.customerId) {
      const customer = await this.prisma.businessContact.findFirst({
        where: {
          id: dto.customerId,
          organizationId,
          status: 'ACTIVE',
          roles: { some: { role: 'CUSTOMER' } },
        },
      });
      if (!customer) throw new BadRequestException('Active customer not found in organization');
    }
    return this.prisma.posCart.create({
      data: { organizationId, userId, stockLocationId: location.id, customerId: dto.customerId },
    });
  }

  getCart(tenant: TenantContext, userId: string, id: string) {
    return this.cart(tenant.organizationId, userId, id);
  }

  async addItem(tenant: TenantContext, userId: string, cartId: string, dto: AddCartItemDto) {
    const organizationId = tenant.organizationId;
    const cart = await this.cart(organizationId, userId, cartId);
    if (cart.status !== 'ACTIVE') throw new ConflictException('Cart is not active');
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        id: dto.variantId,
        organizationId,
        isActive: true,
        product: { status: 'ACTIVE', deletedAt: null },
      },
      include: { product: { include: { baseUnit: true } } },
    });
    if (!variant) throw new BadRequestException('Active product variant not found');
    const quantity = decimal(dto.quantity);
    if (quantity.lte(0) || quantity.decimalPlaces() > variant.product.baseUnit.precision)
      throw new BadRequestException('Invalid quantity precision');
    await this.prisma.posCartItem.upsert({
      where: {
        organizationId_cartId_productVariantId: {
          organizationId,
          cartId,
          productVariantId: variant.id,
        },
      },
      create: {
        organizationId,
        cartId,
        productVariantId: variant.id,
        quantity,
        quotedUnitPrice: variant.salePrice,
      },
      update: { quantity: { increment: quantity }, quotedUnitPrice: variant.salePrice },
    });
    return this.cart(organizationId, userId, cartId);
  }

  async updateItem(
    tenant: TenantContext,
    userId: string,
    cartId: string,
    itemId: string,
    dto: UpdateCartItemDto,
  ) {
    const organizationId = tenant.organizationId;
    const cart = await this.cart(organizationId, userId, cartId);
    if (cart.status !== 'ACTIVE') throw new ConflictException('Cart is not active');
    const item = cart.items.find((entry) => entry.id === itemId);
    if (!item) throw new NotFoundException('Cart item not found');
    const quantity = decimal(dto.quantity);
    if (quantity.lte(0) || quantity.decimalPlaces() > item.variant.product.baseUnit.precision)
      throw new BadRequestException('Invalid quantity precision');
    await this.prisma.posCartItem.update({ where: { id: itemId }, data: { quantity } });
    return this.cart(organizationId, userId, cartId);
  }

  async removeItem(tenant: TenantContext, userId: string, cartId: string, itemId: string) {
    const organizationId = tenant.organizationId;
    const cart = await this.cart(organizationId, userId, cartId);
    if (cart.status !== 'ACTIVE') throw new ConflictException('Cart is not active');
    if (!cart.items.some((item) => item.id === itemId))
      throw new NotFoundException('Cart item not found');
    await this.prisma.posCartItem.delete({ where: { id: itemId } });
    return this.cart(organizationId, userId, cartId);
  }

  async quote(tenant: TenantContext, userId: string, cartId: string) {
    const cart = await this.cart(tenant.organizationId, userId, cartId);
    if (!cart.items.length) throw new BadRequestException('Cart is empty');
    const currencies = new Set(cart.items.map((item) => item.variant.currency));
    if (currencies.size !== 1)
      throw new BadRequestException('Mixed-currency carts are not supported');
    const lines = cart.items.map((item) => {
      const lineTotal = asMoney(item.variant.salePrice.mul(item.quantity));
      return {
        itemId: item.id,
        variantId: item.productVariantId,
        quantity: item.quantity.toString(),
        unitPrice: item.variant.salePrice.toString(),
        lineTotal: lineTotal.toString(),
      };
    });
    const subtotal = lines.reduce((sum, line) => sum.plus(line.lineTotal), decimal('0'));
    return {
      currency: [...currencies][0],
      lines,
      subtotal: subtotal.toString(),
      discountTotal: '0.000',
      taxTotal: '0.000',
      grandTotal: subtotal.toString(),
      pricingNotice:
        'No tax or discount configuration is enabled; server prices are authoritative.',
    };
  }

  async checkout(
    tenant: TenantContext,
    userId: string,
    cartId: string,
    key: string,
    dto: CheckoutDto,
  ) {
    if (!key || key.length > 128)
      throw new BadRequestException('Idempotency-Key is required (max 128 characters)');
    const organizationId = tenant.organizationId;
    const requestHash = createHash('sha256')
      .update(JSON.stringify({ cartId, userId, dto }))
      .digest('hex');
    const prior = await this.prisma.sale.findUnique({
      where: { organizationId_checkoutKey: { organizationId, checkoutKey: key } },
      include: { items: true, payments: true },
    });
    if (prior) {
      if (prior.requestHash !== requestHash)
        throw new ConflictException('Idempotency key reused with different request');
      return prior;
    }
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM pos_carts WHERE id=${cartId}::uuid AND "organizationId"=${organizationId}::uuid AND "userId"=${userId}::uuid FOR UPDATE`;
          const cart = await tx.posCart.findFirst({
            where: { id: cartId, organizationId, userId, status: 'ACTIVE' },
            include: {
              items: {
                include: { variant: { include: { product: { include: { baseUnit: true } } } } },
              },
              location: true,
            },
          });
          if (!cart) throw new NotFoundException('Active cart not found');
          if (!cart.location.isActive || !cart.items.length)
            throw new BadRequestException('Active location and nonempty cart required');
          if (cart.customerId) {
            const customer = await tx.businessContact.findFirst({
              where: {
                id: cart.customerId,
                organizationId,
                status: 'ACTIVE',
                roles: { some: { role: 'CUSTOMER' } },
              },
            });
            if (!customer) throw new BadRequestException('Customer is no longer active');
          }
          const currencies = new Set(cart.items.map((item) => item.variant.currency));
          if (currencies.size !== 1)
            throw new BadRequestException('Mixed-currency carts are not supported');
          const currency = [...currencies][0];
          const lines = cart.items
            .map((item) => {
              const variant = item.variant;
              if (
                !variant.isActive ||
                variant.product.status !== 'ACTIVE' ||
                variant.product.deletedAt
              )
                throw new BadRequestException('Inactive item in cart');
              if (
                item.quantity.lte(0) ||
                item.quantity.decimalPlaces() > variant.product.baseUnit.precision
              )
                throw new BadRequestException('Invalid quantity precision');
              return { item, variant, lineTotal: asMoney(variant.salePrice.mul(item.quantity)) };
            })
            .sort((a, b) => a.variant.id.localeCompare(b.variant.id));
          const subtotal = lines.reduce((sum, line) => sum.plus(line.lineTotal), decimal('0'));
          if (!decimal(dto.amount).eq(subtotal))
            throw new BadRequestException('Full exact payment is required; refresh the cart quote');
          if (dto.method !== SalePaymentMethod.CASH && !dto.reference?.trim())
            throw new BadRequestException(
              'Reference required for manually recorded external payment',
            );
          const id = randomUUID();
          const saleNumber = `S-${id.slice(0, 13).toUpperCase()}`;
          const operation = await tx.inventoryOperation.create({
            data: {
              organizationId,
              idempotencyKey: `sale:${id}`,
              operationType: 'SALE',
              requestHash,
              performedById: userId,
            },
          });
          const sale = await tx.sale.create({
            data: {
              id,
              organizationId,
              saleNumber,
              checkoutKey: key,
              requestHash,
              customerId: cart.customerId,
              stockLocationId: cart.stockLocationId,
              cashierId: userId,
              status: 'COMPLETED',
              subtotal,
              discountTotal: 0,
              taxTotal: 0,
              grandTotal: subtotal,
              currency,
              completedAt: new Date(),
            },
          });
          for (const line of lines) {
            await tx.saleItem.create({
              data: {
                organizationId,
                saleId: id,
                productVariantId: line.variant.id,
                productNameSnapshot: line.variant.product.name,
                skuSnapshot: line.variant.sku,
                quantity: line.item.quantity,
                unitPrice: line.variant.salePrice,
                discountAmount: 0,
                taxRate: 0,
                taxAmount: 0,
                lineTotal: line.lineTotal,
              },
            });
            if (line.variant.product.trackInventory) {
              await this.inventory.postBusinessMovement(tx, {
                organizationId,
                actorId: userId,
                operationId: operation.id,
                variantId: line.variant.id,
                locationId: cart.stockLocationId,
                quantity: line.item.quantity,
                kind: 'SALE',
                reason: `Sale ${saleNumber}`,
              });
            }
          }
          await tx.salePayment.create({
            data: {
              organizationId,
              saleId: id,
              method: dto.method,
              amount: subtotal,
              currency,
              reference: dto.reference?.trim(),
              recordedById: userId,
            },
          });
          await tx.posCart.update({
            where: { id_organizationId: { id: cartId, organizationId } },
            data: { status: 'CHECKED_OUT' },
          });
          await tx.inventoryOperation.update({
            where: { id: operation.id },
            data: { completedAt: new Date(), resultPayload: { saleId: id } },
          });
          await tx.inventoryOutboxEvent.create({
            data: {
              organizationId,
              eventType: 'SALE_COMPLETED',
              aggregateId: id,
              payload: { saleId: id },
            },
          });
          await tx.auditLog.create({
            data: {
              organizationId,
              actorId: userId,
              action: 'sale.completed',
              entityType: 'Sale',
              entityId: id,
              metadata: { saleNumber, total: subtotal.toString() },
            },
          });
          return tx.sale.findUniqueOrThrow({
            where: { id: sale.id },
            include: { items: true, payments: true },
          });
        },
        { timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.prisma.sale.findUnique({
          where: { organizationId_checkoutKey: { organizationId, checkoutKey: key } },
          include: { items: true, payments: true },
        });
        if (existing) {
          if (existing.requestHash !== requestHash)
            throw new ConflictException('Idempotency key reused with different request');
          return existing;
        }
      }
      throw error;
    }
  }

  async list(tenant: TenantContext, page: SalesPageDto) {
    const where: Prisma.SaleWhereInput = {
      organizationId: tenant.organizationId,
      ...(page.status ? { status: page.status } : {}),
      ...(page.customerId ? { customerId: page.customerId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.sale.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
        include: { items: true, payments: true },
      }),
      this.prisma.sale.count({ where }),
    ]);
    return { items, total, offset: page.offset, limit: page.limit };
  }

  async get(tenant: TenantContext, id: string) {
    const sale = await this.prisma.sale.findFirst({
      where: { id, organizationId: tenant.organizationId },
      include: { items: true, payments: true, returns: true, receipt: true },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    return sale;
  }
}
