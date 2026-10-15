import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockMovementType } from '../../generated/prisma';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { StockCommandDto } from './inventory.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  /** Post a business movement inside the caller's transaction; never commits independently. */
  async postBusinessMovement(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      actorId: string;
      operationId: string;
      variantId: string;
      locationId: string;
      quantity: Prisma.Decimal;
      kind: 'SALE' | 'SALE_RETURN' | 'PURCHASE_RECEIPT' | 'SUPPLIER_RETURN';
      reason: string;
    },
  ) {
    const { organizationId, actorId, operationId, variantId, locationId, quantity, kind, reason } =
      input;
    if (!quantity.isFinite() || quantity.lte(0))
      throw new BadRequestException('Quantity must be positive');
    if (kind === 'SALE_RETURN' || kind === 'PURCHASE_RECEIPT') {
      await tx.stockBalance.upsert({
        where: {
          organizationId_productVariantId_stockLocationId: {
            organizationId,
            productVariantId: variantId,
            stockLocationId: locationId,
          },
        },
        create: {
          organizationId,
          productVariantId: variantId,
          stockLocationId: locationId,
          quantity: 0,
        },
        update: {},
      });
    }
    const [locked] = await tx.$queryRaw<Array<{ id: string; quantity: Prisma.Decimal }>>`
      SELECT id, quantity FROM stock_balances
      WHERE "organizationId"=${organizationId}::uuid
        AND "productVariantId"=${variantId}::uuid
        AND "stockLocationId"=${locationId}::uuid
      FOR UPDATE`;
    if (!locked) throw new ConflictException('INSUFFICIENT_STOCK');
    const delta = kind === 'SALE' || kind === 'SUPPLIER_RETURN' ? quantity.negated() : quantity;
    const after = locked.quantity.plus(delta);
    if (after.lt(0)) throw new ConflictException('INSUFFICIENT_STOCK');
    const movement = await tx.stockMovement.create({
      data: {
        organizationId,
        productVariantId: variantId,
        stockLocationId: locationId,
        operationId,
        movementType: kind,
        quantityDelta: delta,
        quantityBefore: locked.quantity,
        quantityAfter: after,
        reason,
        performedById: actorId,
      },
    });
    await tx.stockBalance.update({
      where: { id: locked.id },
      data: { quantity: after, version: { increment: 1 } },
    });
    await tx.inventoryOutboxEvent.create({
      data: {
        organizationId,
        eventType: 'INVENTORY_CHANGED',
        aggregateId: movement.id,
        payload: { variantId, locationId, quantity: after.toString() },
      },
    });
    return movement;
  }

  async locations(organizationId: string) {
    return this.prisma.stockLocation.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  async list(organizationId: string) {
    return this.prisma.stockBalance.findMany({
      where: { organizationId },
      include: {
        variant: {
          select: { id: true, sku: true, name: true, product: { select: { name: true } } },
        },
        location: { select: { id: true, code: true, name: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
  }

  async history(organizationId: string, variantId: string) {
    return this.prisma.stockMovement.findMany({
      where: { organizationId, productVariantId: variantId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
  }

  async operation(organizationId: string, id: string) {
    const operation = await this.prisma.inventoryOperation.findFirst({
      where: { id, organizationId },
      include: { movements: true },
    });
    if (!operation) throw new NotFoundException('Inventory operation not found');
    return operation;
  }

  async reconcile(organizationId: string) {
    const rows = await this.prisma.$queryRaw<
      Array<{
        productVariantId: string;
        stockLocationId: string;
        balance: Prisma.Decimal;
        ledger: Prisma.Decimal;
      }>
    >`
      SELECT b."productVariantId", b."stockLocationId", b.quantity AS balance,
        COALESCE(SUM(m."quantityDelta"), 0)::decimal(19,3) AS ledger
      FROM stock_balances b LEFT JOIN stock_movements m
        ON m."organizationId" = b."organizationId" AND m."productVariantId" = b."productVariantId" AND m."stockLocationId" = b."stockLocationId"
      WHERE b."organizationId" = ${organizationId}::uuid
      GROUP BY b.id HAVING b.quantity <> COALESCE(SUM(m."quantityDelta"), 0)`;
    return { consistent: rows.length === 0, discrepancies: rows };
  }

  async mutate(
    organizationId: string,
    actorId: string,
    key: string,
    kind: 'OPENING' | 'ADJUSTMENT' | 'REVERSAL',
    input: StockCommandDto,
    reversesMovementId?: string,
  ) {
    if (!key || key.length > 128)
      throw new BadRequestException('Idempotency-Key is required (max 128 characters)');
    const amount = new Prisma.Decimal(input.quantity);
    if (!amount.isFinite() || amount.lte(0))
      throw new BadRequestException('Quantity must be positive');
    if (kind === 'OPENING' && input.direction === 'DECREASE')
      throw new BadRequestException('Opening stock cannot decrease quantity');
    const delta = input.direction === 'DECREASE' ? amount.negated() : amount;
    const hash = createHash('sha256')
      .update(JSON.stringify({ kind, input, reversesMovementId }))
      .digest('hex');
    const existing = await this.prisma.inventoryOperation.findUnique({
      where: { organizationId_idempotencyKey: { organizationId, idempotencyKey: key } },
      include: { movements: true },
    });
    if (existing) {
      if (existing.requestHash !== hash)
        throw new ConflictException('Idempotency key reused with different payload');
      return existing;
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const variant = await tx.productVariant.findFirst({
              where: { id: input.variantId, organizationId },
              include: { product: { include: { baseUnit: true } } },
            });
            if (
              !variant ||
              !variant.isActive ||
              !variant.product.trackInventory ||
              variant.product.deletedAt ||
              variant.product.productType === 'SERVICE'
            )
              throw new BadRequestException('Active stock-tracked variant required');
            const precision = variant.product.baseUnit.precision;
            if (amount.decimalPlaces() > precision)
              throw new BadRequestException(
                `Quantity supports at most ${precision} decimal places`,
              );
            let location = input.locationId
              ? await tx.stockLocation.findFirst({
                  where: { id: input.locationId, organizationId, isActive: true },
                })
              : await tx.stockLocation.findFirst({
                  where: { organizationId, isDefault: true, isActive: true },
                });
            if (!location && !input.locationId) {
              location = await tx.stockLocation.upsert({
                where: { organizationId_code: { organizationId, code: 'DEFAULT' } },
                create: { organizationId, code: 'DEFAULT', name: 'Main location', isDefault: true },
                update: {},
              });
            }
            if (!location) throw new NotFoundException('Stock location not found');
            const operation = await tx.inventoryOperation.create({
              data: {
                organizationId,
                idempotencyKey: key,
                operationType: kind,
                requestHash: hash,
                performedById: actorId,
              },
            });
            await tx.stockBalance.upsert({
              where: {
                organizationId_productVariantId_stockLocationId: {
                  organizationId,
                  productVariantId: input.variantId,
                  stockLocationId: location.id,
                },
              },
              create: {
                organizationId,
                productVariantId: input.variantId,
                stockLocationId: location.id,
                quantity: 0,
              },
              update: {},
            });
            const [locked] = await tx.$queryRaw<Array<{ id: string; quantity: Prisma.Decimal }>>`
          SELECT id, quantity FROM stock_balances WHERE "organizationId"=${organizationId}::uuid AND "productVariantId"=${input.variantId}::uuid AND "stockLocationId"=${location.id}::uuid FOR UPDATE`;
            if (kind === 'OPENING') {
              const prior = await tx.stockMovement.count({
                where: {
                  organizationId,
                  productVariantId: input.variantId,
                  stockLocationId: location.id,
                },
              });
              if (prior) throw new ConflictException('Opening stock already initialized');
            }
            const after = locked.quantity.plus(delta);
            if (after.lt(0)) throw new ConflictException('INSUFFICIENT_STOCK');
            const movementType: StockMovementType =
              kind === 'OPENING'
                ? 'OPENING_STOCK'
                : kind === 'REVERSAL'
                  ? 'REVERSAL'
                  : delta.gt(0)
                    ? 'MANUAL_INCREASE'
                    : 'MANUAL_DECREASE';
            const movement = await tx.stockMovement.create({
              data: {
                organizationId,
                productVariantId: input.variantId,
                stockLocationId: location.id,
                operationId: operation.id,
                movementType,
                quantityDelta: delta,
                quantityBefore: locked.quantity,
                quantityAfter: after,
                reason: input.reason,
                notes: input.notes,
                reversesMovementId,
                performedById: actorId,
              },
            });
            await tx.stockBalance.update({
              where: { id: locked.id },
              data: { quantity: after, version: { increment: 1 } },
            });
            await tx.inventoryOutboxEvent.create({
              data: {
                organizationId,
                eventType: 'INVENTORY_CHANGED',
                aggregateId: movement.id,
                payload: {
                  variantId: input.variantId,
                  locationId: location.id,
                  quantity: after.toString(),
                },
              },
            });
            await tx.auditLog.create({
              data: {
                organizationId,
                actorId,
                action: `inventory.${kind.toLowerCase()}`,
                entityType: 'stock_movement',
                entityId: movement.id,
                metadata: { quantityDelta: delta.toString(), operationId: operation.id },
              },
            });
            return tx.inventoryOperation.update({
              where: { id: operation.id },
              data: {
                completedAt: new Date(),
                resultPayload: { movementId: movement.id, quantity: after.toString() },
              },
              include: { movements: true },
            });
          },
          { timeout: 10000 },
        );
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const prior = await this.prisma.inventoryOperation.findUnique({
            where: { organizationId_idempotencyKey: { organizationId, idempotencyKey: key } },
            include: { movements: true },
          });
          if (prior) {
            if (prior.requestHash !== hash)
              throw new ConflictException('Idempotency key reused with different payload');
            return prior;
          }
        }
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          ['P2002', 'P2034'].includes(error.code) &&
          attempt < 2
        )
          continue;
        throw error;
      }
    }
    throw new ConflictException('Inventory operation could not be committed');
  }

  async reverse(
    organizationId: string,
    actorId: string,
    key: string,
    movementId: string,
    reason: string,
  ) {
    const original = await this.prisma.stockMovement.findFirst({
      where: { id: movementId, organizationId },
    });
    if (!original || original.movementType === 'REVERSAL')
      throw new NotFoundException('Reversible movement not found');
    const prior = await this.prisma.stockMovement.findUnique({
      where: { reversesMovementId: movementId },
      include: { operation: true },
    });
    if (prior) {
      if (prior.operation.idempotencyKey === key && prior.reason === reason)
        return this.operation(organizationId, prior.operationId);
      throw new ConflictException('Movement already reversed');
    }
    return this.mutate(
      organizationId,
      actorId,
      key,
      'REVERSAL',
      {
        variantId: original.productVariantId,
        locationId: original.stockLocationId,
        quantity: original.quantityDelta.negated().abs().toString(),
        direction: original.quantityDelta.gt(0) ? 'DECREASE' : 'INCREASE',
        reason,
      },
      movementId,
    );
  }
}
