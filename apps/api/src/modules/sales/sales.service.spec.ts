import { ConflictException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { InventoryService } from '../inventory/inventory.service';
import type { TenantContext } from '../organizations/tenant-context';
import { SalesService } from './sales.service';

const tenant: TenantContext = {
  organizationId: '11111111-1111-4111-8111-111111111111',
  membershipId: '22222222-2222-4222-8222-222222222222',
  roleId: '33333333-3333-4333-8333-333333333333',
  roleName: 'CASHIER',
  permissions: ['sales.create', 'sales.checkout'],
};

describe('SalesService', () => {
  it('quotes using current server price and exact decimal rounding', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 'cart-id',
      items: [
        {
          id: 'item-id',
          productVariantId: 'variant-id',
          quantity: new Prisma.Decimal('3'),
          variant: { salePrice: new Prisma.Decimal('1.335'), currency: 'TND' },
        },
      ],
    });
    const service = new SalesService(
      { posCart: { findFirst } } as unknown as PrismaService,
      {} as InventoryService,
    );
    const quote = await service.quote(tenant, 'user-id', 'cart-id');
    expect(quote.grandTotal).toBe('4.005');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'cart-id', organizationId: tenant.organizationId, userId: 'user-id' },
      }),
    );
  });

  it('rejects an idempotency key used for a different checkout request', async () => {
    const prisma = {
      sale: { findUnique: jest.fn().mockResolvedValue({ requestHash: 'other-request' }) },
    } as unknown as PrismaService;
    const service = new SalesService(prisma, {} as InventoryService);
    await expect(
      service.checkout(tenant, 'user-id', 'cart-id', 'key-1', { method: 'CASH', amount: '1.000' }),
    ).rejects.toThrow(ConflictException);
  });
});
