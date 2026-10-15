import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PurchaseOrderStatus } from '../../generated/prisma';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import type { TenantContext } from '../organizations/tenant-context';
import {
  CreateGoodsReceiptDto,
  CreatePurchaseOrderDto,
  PurchasePageDto,
  ReorderRuleDto,
  SupplierProductDto,
  UpdatePurchaseOrderDto,
} from './purchases.dto';

const decimal = (value: string) => new Prisma.Decimal(value);
const money = (value: Prisma.Decimal) => value.toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);

@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  private async order(organizationId: string, id: string) {
    const order = await this.prisma.purchaseOrder.findFirst({
      where: { organizationId, id },
      include: {
        items: true,
        approvals: { orderBy: { createdAt: 'asc' } },
        receipts: { include: { items: true }, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    return order;
  }

  async list(tenant: TenantContext, page: PurchasePageDto) {
    const where: Prisma.PurchaseOrderWhereInput = {
      organizationId: tenant.organizationId,
      ...(page.status ? { status: page.status } : {}),
      ...(page.supplierId ? { supplierId: page.supplierId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.purchaseOrder.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
        include: { items: true },
      }),
      this.prisma.purchaseOrder.count({ where }),
    ]);
    return { items, total, offset: page.offset, limit: page.limit };
  }

  get(tenant: TenantContext, id: string) {
    return this.order(tenant.organizationId, id);
  }

  async create(tenant: TenantContext, actorId: string, dto: CreatePurchaseOrderDto) {
    const organizationId = tenant.organizationId;
    if (dto.items.length > 100) throw new BadRequestException('At most 100 items per order');
    if (new Set(dto.items.map((item) => item.variantId)).size !== dto.items.length)
      throw new BadRequestException('Duplicate product variant');
    const [supplier, location, organization, variants] = await Promise.all([
      this.prisma.businessContact.findFirst({
        where: {
          id: dto.supplierId,
          organizationId,
          status: 'ACTIVE',
          roles: { some: { role: 'SUPPLIER' } },
        },
      }),
      this.prisma.stockLocation.findFirst({
        where: { id: dto.stockLocationId, organizationId, isActive: true },
      }),
      this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { currency: true },
      }),
      this.prisma.productVariant.findMany({
        where: {
          id: { in: dto.items.map((item) => item.variantId) },
          organizationId,
          isActive: true,
          product: { status: 'ACTIVE', deletedAt: null },
        },
        include: { product: { include: { baseUnit: true } } },
      }),
    ]);
    if (!supplier) throw new BadRequestException('Active supplier not found in organization');
    if (!location) throw new BadRequestException('Active stock location not found in organization');
    if (!organization || variants.length !== dto.items.length)
      throw new BadRequestException('Active product variant not found in organization');
    const byId = new Map(variants.map((variant) => [variant.id, variant]));
    const lines = dto.items.map((item) => {
      const variant = byId.get(item.variantId)!;
      const qty = decimal(item.orderedQuantity);
      const cost = decimal(item.unitCost);
      const discount = decimal(item.discountAmount ?? '0');
      const taxRate = decimal(item.taxRate ?? '0');
      if (variant.currency !== organization.currency)
        throw new BadRequestException('Mixed currency is not supported');
      if (qty.lte(0) || qty.decimalPlaces() > variant.product.baseUnit.precision)
        throw new BadRequestException('Invalid quantity precision');
      const gross = money(qty.mul(cost));
      if (discount.gt(gross)) throw new BadRequestException('Discount cannot exceed line amount');
      const tax = money(gross.minus(discount).mul(taxRate));
      return {
        variant,
        quantity: qty,
        cost,
        discount,
        taxRate,
        tax,
        lineTotal: gross.minus(discount).plus(tax),
        gross,
      };
    });
    const subtotal = lines.reduce((sum, line) => sum.plus(line.gross), decimal('0'));
    const discountTotal = lines.reduce((sum, line) => sum.plus(line.discount), decimal('0'));
    const taxTotal = lines.reduce((sum, line) => sum.plus(line.tax), decimal('0'));
    const grandTotal = subtotal.minus(discountTotal).plus(taxTotal);
    const id = randomUUID();
    const purchaseOrderNumber = `PO-${id.slice(0, 13).toUpperCase()}`;
    return this.prisma.$transaction(async (tx) => {
      await tx.purchaseOrder.create({
        data: {
          id,
          organizationId,
          purchaseOrderNumber,
          supplierId: supplier.id,
          stockLocationId: location.id,
          createdById: actorId,
          currency: organization.currency,
          subtotal,
          discountTotal,
          taxTotal,
          grandTotal,
          expectedDeliveryDate: dto.expectedDeliveryDate
            ? new Date(dto.expectedDeliveryDate)
            : null,
          notes: dto.notes,
        },
      });
      await tx.purchaseOrderItem.createMany({
        data: lines.map((line) => ({
          organizationId,
          purchaseOrderId: id,
          productVariantId: line.variant.id,
          productNameSnapshot: line.variant.product.name,
          skuSnapshot: line.variant.sku,
          orderedQuantity: line.quantity,
          unitCost: line.cost,
          discountAmount: line.discount,
          taxRate: line.taxRate,
          taxAmount: line.tax,
          lineTotal: line.lineTotal,
        })),
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'purchasing.order.created',
          entityType: 'PurchaseOrder',
          entityId: id,
        },
      });
      await tx.inventoryOutboxEvent.create({
        data: {
          organizationId,
          eventType: 'PURCHASE_ORDER_CREATED',
          aggregateId: id,
          payload: { purchaseOrderId: id },
        },
      });
      return tx.purchaseOrder.findUniqueOrThrow({ where: { id }, include: { items: true } });
    });
  }

  async updateDraft(
    tenant: TenantContext,
    actorId: string,
    id: string,
    dto: UpdatePurchaseOrderDto,
  ) {
    const organizationId = tenant.organizationId;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.purchaseOrder.updateMany({
        where: { id, organizationId, status: 'DRAFT', version: dto.version },
        data: {
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(dto.expectedDeliveryDate !== undefined
            ? { expectedDeliveryDate: new Date(dto.expectedDeliveryDate) }
            : {}),
          version: { increment: 1 },
        },
      });
      if (!updated.count)
        throw new ConflictException('Draft is missing, changed, or no longer editable');
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'purchasing.order.updated',
          entityType: 'PurchaseOrder',
          entityId: id,
        },
      });
      return tx.purchaseOrder.findUniqueOrThrow({
        where: { id_organizationId: { id, organizationId } },
        include: { items: true },
      });
    });
  }

  async transition(
    tenant: TenantContext,
    actorId: string,
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'mark-ordered' | 'cancel',
    comment?: string,
  ) {
    const organizationId = tenant.organizationId;
    const from: Record<typeof action, PurchaseOrderStatus[]> = {
      submit: ['DRAFT'],
      approve: ['PENDING_APPROVAL'],
      reject: ['PENDING_APPROVAL'],
      'mark-ordered': ['APPROVED'],
      cancel: ['DRAFT', 'APPROVED'],
    };
    const to: Record<typeof action, PurchaseOrderStatus> = {
      submit: 'PENDING_APPROVAL',
      approve: 'APPROVED',
      reject: 'DRAFT',
      'mark-ordered': 'ORDERED',
      cancel: 'CANCELLED',
    };
    return this.prisma.$transaction(async (tx) => {
      const prior = await tx.purchaseOrder.findFirst({
        where: { id, organizationId },
        select: { status: true },
      });
      if (!prior) throw new NotFoundException('Purchase order not found');
      if (!from[action].includes(prior.status))
        throw new ConflictException(`Cannot ${action} an order in ${prior.status}`);
      const updated = await tx.purchaseOrder.updateMany({
        where: { id, organizationId, status: prior.status },
        data: {
          status: to[action],
          version: { increment: 1 },
          ...(action === 'submit' ? { submittedAt: new Date() } : {}),
          ...(action === 'approve' ? { approvedAt: new Date(), approvedById: actorId } : {}),
          ...(action === 'reject' ? { approvedAt: null, approvedById: null } : {}),
          ...(action === 'mark-ordered' ? { orderedAt: new Date() } : {}),
        },
      });
      if (!updated.count) throw new ConflictException('Purchase order state changed concurrently');
      if (action === 'approve' || action === 'reject')
        await tx.purchaseApproval.create({
          data: {
            organizationId,
            purchaseOrderId: id,
            approverId: actorId,
            action: action === 'approve' ? 'APPROVED' : 'REJECTED',
            comment,
          },
        });
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: `purchasing.order.${action}`,
          entityType: 'PurchaseOrder',
          entityId: id,
        },
      });
      await tx.inventoryOutboxEvent.create({
        data: {
          organizationId,
          eventType: `PURCHASE_ORDER_${action.toUpperCase().replace('-', '_')}`,
          aggregateId: id,
          payload: { purchaseOrderId: id },
        },
      });
      return tx.purchaseOrder.findUniqueOrThrow({
        where: { id_organizationId: { id, organizationId } },
        include: { items: true },
      });
    });
  }

  async receive(tenant: TenantContext, actorId: string, key: string, dto: CreateGoodsReceiptDto) {
    if (!key || key.length > 128)
      throw new BadRequestException('Idempotency-Key is required (max 128 characters)');
    if (new Set(dto.items.map((item) => item.purchaseOrderItemId)).size !== dto.items.length)
      throw new BadRequestException('Duplicate purchase order item');
    const organizationId = tenant.organizationId;
    const requestHash = createHash('sha256').update(JSON.stringify(dto)).digest('hex');
    const lookup = () =>
      this.prisma.goodsReceipt.findUnique({
        where: { organizationId_idempotencyKey: { organizationId, idempotencyKey: key } },
        include: { items: true },
      });
    const prior = await lookup();
    if (prior) {
      if (prior.requestHash !== requestHash)
        throw new ConflictException('Idempotency key reused with different receipt');
      return prior;
    }
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM purchase_orders WHERE id=${dto.purchaseOrderId}::uuid AND "organizationId"=${organizationId}::uuid FOR UPDATE`;
          const order = await tx.purchaseOrder.findFirst({
            where: { id: dto.purchaseOrderId, organizationId },
            include: {
              items: {
                include: { variant: { include: { product: { include: { baseUnit: true } } } } },
              },
              receipts: { where: { status: 'POSTED' }, include: { items: true } },
              location: true,
            },
          });
          if (!order) throw new NotFoundException('Purchase order not found');
          if (!['ORDERED', 'PARTIALLY_RECEIVED'].includes(order.status))
            throw new ConflictException('Order is not available for receiving');
          if (!order.location.isActive)
            throw new ConflictException('Destination location is inactive');
          const byId = new Map(order.items.map((item) => [item.id, item]));
          const acceptedBefore = new Map(order.items.map((item) => [item.id, decimal('0')]));
          for (const receipt of order.receipts)
            for (const item of receipt.items)
              acceptedBefore.set(
                item.purchaseOrderItemId,
                acceptedBefore.get(item.purchaseOrderItemId)!.plus(item.acceptedQuantity),
              );
          const lines = dto.items
            .map((item) => {
              const ordered = byId.get(item.purchaseOrderItemId);
              if (!ordered) throw new BadRequestException('Item not in purchase order');
              const received = decimal(item.receivedQuantity);
              const accepted = decimal(item.acceptedQuantity);
              const rejected = decimal(item.rejectedQuantity);
              if (!received.eq(accepted.plus(rejected)) || accepted.lt(0) || rejected.lt(0))
                throw new BadRequestException('Received must equal accepted plus rejected');
              if (rejected.gt(0) && !item.rejectionReason?.trim())
                throw new BadRequestException('Rejection reason is required');
              if (
                accepted.decimalPlaces() > ordered.variant.product.baseUnit.precision ||
                rejected.decimalPlaces() > ordered.variant.product.baseUnit.precision
              )
                throw new BadRequestException('Invalid quantity precision');
              if (accepted.plus(acceptedBefore.get(ordered.id)!).gt(ordered.orderedQuantity))
                throw new ConflictException('Accepted quantity exceeds outstanding order quantity');
              return {
                ordered,
                received,
                accepted,
                rejected,
                rejectionReason: item.rejectionReason?.trim(),
              };
            })
            .sort((a, b) => a.ordered.productVariantId.localeCompare(b.ordered.productVariantId));
          if (!lines.some((line) => line.accepted.gt(0)))
            throw new BadRequestException('At least one accepted item is required');
          const id = randomUUID();
          const receiptNumber = `GR-${id.slice(0, 13).toUpperCase()}`;
          const operation = await tx.inventoryOperation.create({
            data: {
              organizationId,
              idempotencyKey: `receipt:${id}`,
              operationType: 'PURCHASE_RECEIPT',
              requestHash,
              performedById: actorId,
            },
          });
          await tx.goodsReceipt.create({
            data: {
              id,
              organizationId,
              purchaseOrderId: order.id,
              receiptNumber,
              idempotencyKey: key,
              requestHash,
              receivedById: actorId,
              stockLocationId: order.stockLocationId,
              status: 'POSTED',
              supplierDeliveryReference: dto.supplierDeliveryReference,
              receivedAt: new Date(),
              postedAt: new Date(),
              notes: dto.notes,
            },
          });
          for (const line of lines) {
            await tx.goodsReceiptItem.create({
              data: {
                organizationId,
                goodsReceiptId: id,
                purchaseOrderItemId: line.ordered.id,
                receivedQuantity: line.received,
                acceptedQuantity: line.accepted,
                rejectedQuantity: line.rejected,
                rejectionReason: line.rejectionReason,
              },
            });
            if (line.accepted.gt(0) && line.ordered.variant.product.trackInventory)
              await this.inventory.postBusinessMovement(tx, {
                organizationId,
                actorId,
                operationId: operation.id,
                variantId: line.ordered.productVariantId,
                locationId: order.stockLocationId,
                quantity: line.accepted,
                kind: 'PURCHASE_RECEIPT',
                reason: `Goods receipt ${receiptNumber}`,
              });
          }
          const acceptedNow = new Map(acceptedBefore);
          for (const line of lines)
            acceptedNow.set(line.ordered.id, acceptedNow.get(line.ordered.id)!.plus(line.accepted));
          const complete = order.items.every((item) =>
            acceptedNow.get(item.id)!.gte(item.orderedQuantity),
          );
          await tx.purchaseOrder.update({
            where: { id_organizationId: { id: order.id, organizationId } },
            data: {
              status: complete ? 'RECEIVED' : 'PARTIALLY_RECEIVED',
              version: { increment: 1 },
            },
          });
          await tx.inventoryOperation.update({
            where: { id: operation.id },
            data: { completedAt: new Date(), resultPayload: { goodsReceiptId: id } },
          });
          await tx.inventoryOutboxEvent.create({
            data: {
              organizationId,
              eventType: 'PURCHASING_GOODS_RECEIVED',
              aggregateId: id,
              payload: { goodsReceiptId: id, purchaseOrderId: order.id },
            },
          });
          await tx.auditLog.create({
            data: {
              organizationId,
              actorId,
              action: 'purchasing.goods.received',
              entityType: 'GoodsReceipt',
              entityId: id,
            },
          });
          return tx.goodsReceipt.findUniqueOrThrow({
            where: { id_organizationId: { id, organizationId } },
            include: { items: true },
          });
        },
        { timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await lookup();
        if (existing) {
          if (existing.requestHash !== requestHash)
            throw new ConflictException('Idempotency key reused with different receipt');
          return existing;
        }
      }
      throw error;
    }
  }

  async receipts(tenant: TenantContext, page: PurchasePageDto) {
    const where = { organizationId: tenant.organizationId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.goodsReceipt.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
        include: { items: true },
      }),
      this.prisma.goodsReceipt.count({ where }),
    ]);
    return { items, total, offset: page.offset, limit: page.limit };
  }

  async receipt(tenant: TenantContext, id: string) {
    const receipt = await this.prisma.goodsReceipt.findFirst({
      where: { id, organizationId: tenant.organizationId },
      include: { items: true },
    });
    if (!receipt) throw new NotFoundException('Goods receipt not found');
    return receipt;
  }

  async setReorderRule(tenant: TenantContext, actorId: string, dto: ReorderRuleDto) {
    const organizationId = tenant.organizationId;
    const minimumQuantity = decimal(dto.minimumQuantity);
    const targetQuantity = decimal(dto.targetQuantity);
    if (targetQuantity.lt(minimumQuantity))
      throw new BadRequestException('Target must be at least minimum');
    const [variant, location] = await Promise.all([
      this.prisma.productVariant.findFirst({
        where: {
          id: dto.variantId,
          organizationId,
          isActive: true,
          product: { trackInventory: true, status: 'ACTIVE' },
        },
      }),
      this.prisma.stockLocation.findFirst({
        where: { id: dto.stockLocationId, organizationId, isActive: true },
      }),
    ]);
    if (!variant || !location)
      throw new BadRequestException('Active stock-tracked variant and location required');
    return this.prisma.$transaction(async (tx) => {
      const rule = await tx.reorderRule.upsert({
        where: {
          organizationId_productVariantId_stockLocationId: {
            organizationId,
            productVariantId: variant.id,
            stockLocationId: location.id,
          },
        },
        create: {
          organizationId,
          productVariantId: variant.id,
          stockLocationId: location.id,
          minimumQuantity,
          targetQuantity,
        },
        update: { minimumQuantity, targetQuantity },
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'purchasing.restock.rule.updated',
          entityType: 'ReorderRule',
          entityId: rule.id,
        },
      });
      return rule;
    });
  }

  async setSupplierProduct(tenant: TenantContext, actorId: string, dto: SupplierProductDto) {
    const organizationId = tenant.organizationId;
    const [supplier, variant] = await Promise.all([
      this.prisma.businessContact.findFirst({
        where: {
          id: dto.supplierId,
          organizationId,
          status: 'ACTIVE',
          roles: { some: { role: 'SUPPLIER' } },
        },
      }),
      this.prisma.productVariant.findFirst({
        where: { id: dto.variantId, organizationId, isActive: true },
      }),
    ]);
    if (!supplier || !variant)
      throw new BadRequestException('Active supplier and variant required');
    return this.prisma.$transaction(async (tx) => {
      if (dto.isPreferred)
        await tx.supplierProduct.updateMany({
          where: { organizationId, productVariantId: variant.id, isPreferred: true },
          data: { isPreferred: false },
        });
      const data = {
        supplierSku: dto.supplierSku,
        lastPurchaseCost: dto.lastPurchaseCost ? decimal(dto.lastPurchaseCost) : null,
        currency: dto.currency,
        minimumOrderQuantity: decimal(dto.minimumOrderQuantity),
        leadTimeDays: dto.leadTimeDays,
        isPreferred: dto.isPreferred ?? false,
      };
      const link = await tx.supplierProduct.upsert({
        where: {
          organizationId_supplierId_productVariantId: {
            organizationId,
            supplierId: supplier.id,
            productVariantId: variant.id,
          },
        },
        create: { organizationId, supplierId: supplier.id, productVariantId: variant.id, ...data },
        update: data,
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'purchasing.supplier_product.updated',
          entityType: 'SupplierProduct',
          entityId: link.id,
        },
      });
      return link;
    });
  }

  supplierProducts(tenant: TenantContext) {
    return this.prisma.supplierProduct.findMany({
      where: { organizationId: tenant.organizationId },
      orderBy: [{ isPreferred: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
    });
  }

  recommendations(tenant: TenantContext) {
    return this.prisma.reorderRecommendation.findMany({
      where: { organizationId: tenant.organizationId, status: 'OPEN' },
      orderBy: { generatedAt: 'desc' },
      take: 100,
    });
  }

  async generateRecommendations(tenant: TenantContext, actorId: string) {
    const organizationId = tenant.organizationId;
    const [rules, balances, orders, suppliers] = await Promise.all([
      this.prisma.reorderRule.findMany({ where: { organizationId } }),
      this.prisma.stockBalance.findMany({ where: { organizationId } }),
      this.prisma.purchaseOrder.findMany({
        where: { organizationId, status: { in: ['ORDERED', 'PARTIALLY_RECEIVED'] } },
        include: {
          items: true,
          receipts: { where: { status: 'POSTED' }, include: { items: true } },
        },
      }),
      this.prisma.supplierProduct.findMany({ where: { organizationId, isPreferred: true } }),
    ]);
    const byKey = (variantId: string, locationId: string) => `${variantId}:${locationId}`;
    const onHand = new Map(
      balances.map((balance) => [
        byKey(balance.productVariantId, balance.stockLocationId),
        balance.quantity,
      ]),
    );
    const incoming = new Map<string, Prisma.Decimal>();
    for (const order of orders) {
      const accepted = new Map<string, Prisma.Decimal>();
      for (const receipt of order.receipts)
        for (const item of receipt.items)
          accepted.set(
            item.purchaseOrderItemId,
            (accepted.get(item.purchaseOrderItemId) ?? decimal('0')).plus(item.acceptedQuantity),
          );
      for (const item of order.items) {
        const remaining = Prisma.Decimal.max(
          decimal('0'),
          item.orderedQuantity.minus(accepted.get(item.id) ?? decimal('0')),
        );
        const key = byKey(item.productVariantId, order.stockLocationId);
        incoming.set(key, (incoming.get(key) ?? decimal('0')).plus(remaining));
      }
    }
    const preferred = new Map(suppliers.map((supplier) => [supplier.productVariantId, supplier]));
    const result = [];
    for (const rule of rules) {
      const key = byKey(rule.productVariantId, rule.stockLocationId);
      const current = onHand.get(key) ?? decimal('0');
      const expected = incoming.get(key) ?? decimal('0');
      const projected = current.plus(expected);
      if (projected.gte(rule.minimumQuantity)) continue;
      const supplier = preferred.get(rule.productVariantId);
      const raw = Prisma.Decimal.max(decimal('0'), rule.targetQuantity.minus(projected));
      const suggested = supplier ? Prisma.Decimal.max(raw, supplier.minimumOrderQuantity) : raw;
      if (suggested.lte(0)) continue;
      const existing = await this.prisma.reorderRecommendation.findFirst({
        where: {
          organizationId,
          productVariantId: rule.productVariantId,
          stockLocationId: rule.stockLocationId,
          status: 'OPEN',
        },
      });
      const data = {
        currentQuantity: current,
        incomingQuantity: expected,
        minimumQuantity: rule.minimumQuantity,
        suggestedQuantity: suggested,
        preferredSupplierId: supplier?.supplierId ?? null,
      };
      const recommendation = existing
        ? await this.prisma.reorderRecommendation.update({ where: { id: existing.id }, data })
        : await this.prisma.reorderRecommendation.create({
            data: {
              organizationId,
              productVariantId: rule.productVariantId,
              stockLocationId: rule.stockLocationId,
              ...data,
            },
          });
      result.push(recommendation);
    }
    await this.prisma.auditLog.create({
      data: {
        organizationId,
        actorId,
        action: 'purchasing.restock.generated',
        entityType: 'ReorderRecommendation',
        entityId: randomUUID(),
        metadata: { count: result.length },
      },
    });
    return result;
  }
}
