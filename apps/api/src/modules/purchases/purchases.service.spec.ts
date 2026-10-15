import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { InventoryService } from '../inventory/inventory.service';
import type { TenantContext } from '../organizations/tenant-context';
import { PurchasesService } from './purchases.service';

const tenant: TenantContext = {
  organizationId: '11111111-1111-4111-8111-111111111111',
  membershipId: '22222222-2222-4222-8222-222222222222',
  roleId: '33333333-3333-4333-8333-333333333333',
  roleName: 'MANAGER',
  permissions: ['purchasing.read', 'purchasing.receive'],
};

describe('PurchasesService', () => {
  it('scopes purchase-order reads to the current organization', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new PurchasesService(
      { purchaseOrder: { findFirst } } as unknown as PrismaService,
      {} as InventoryService,
    );
    await expect(service.get(tenant, 'order-id')).rejects.toThrow();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: tenant.organizationId, id: 'order-id' } }),
    );
  });

  it('rejects a reused receipt key with a different request', async () => {
    const prisma = {
      goodsReceipt: { findUnique: jest.fn().mockResolvedValue({ requestHash: 'different' }) },
    } as unknown as PrismaService;
    const service = new PurchasesService(prisma, {} as InventoryService);
    await expect(
      service.receive(tenant, 'actor-id', 'receipt-key', {
        purchaseOrderId: 'order-id',
        items: [
          {
            purchaseOrderItemId: 'line-id',
            receivedQuantity: '1',
            acceptedQuantity: '1',
            rejectedQuantity: '0',
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects a reorder target below the minimum before writing', async () => {
    const service = new PurchasesService({} as PrismaService, {} as InventoryService);
    await expect(
      service.setReorderRule(tenant, 'actor-id', {
        variantId: 'variant-id',
        stockLocationId: 'location-id',
        minimumQuantity: '5',
        targetQuantity: '4',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('subtracts accepted receipts from incoming stock in reorder suggestions', async () => {
    const rule = {
      productVariantId: 'variant-id',
      stockLocationId: 'location-id',
      minimumQuantity: new Prisma.Decimal('10'),
      targetQuantity: new Prisma.Decimal('20'),
    };
    const create = jest
      .fn()
      .mockImplementation(({ data }) => Promise.resolve({ id: 'recommendation-id', ...data }));
    const prisma = {
      reorderRule: { findMany: jest.fn().mockResolvedValue([rule]) },
      stockBalance: {
        findMany: jest.fn().mockResolvedValue([
          {
            productVariantId: 'variant-id',
            stockLocationId: 'location-id',
            quantity: new Prisma.Decimal('3'),
          },
        ]),
      },
      purchaseOrder: {
        findMany: jest.fn().mockResolvedValue([
          {
            stockLocationId: 'location-id',
            items: [
              {
                id: 'line-id',
                productVariantId: 'variant-id',
                orderedQuantity: new Prisma.Decimal('5'),
              },
            ],
            receipts: [
              {
                items: [
                  { purchaseOrderItemId: 'line-id', acceptedQuantity: new Prisma.Decimal('2') },
                ],
              },
            ],
          },
        ]),
      },
      supplierProduct: { findMany: jest.fn().mockResolvedValue([]) },
      reorderRecommendation: { findFirst: jest.fn().mockResolvedValue(null), create },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    } as unknown as PrismaService;
    const result = await new PurchasesService(
      prisma,
      {} as InventoryService,
    ).generateRecommendations(tenant, 'actor-id');
    expect(result).toHaveLength(1);
    const saved = create.mock.calls[0][0] as {
      data: {
        currentQuantity: Prisma.Decimal;
        incomingQuantity: Prisma.Decimal;
        suggestedQuantity: Prisma.Decimal;
      };
    };
    expect(saved.data.currentQuantity.toString()).toBe('3');
    expect(saved.data.incomingQuantity.toString()).toBe('3');
    expect(saved.data.suggestedQuantity.toString()).toBe('14');
  });
});
