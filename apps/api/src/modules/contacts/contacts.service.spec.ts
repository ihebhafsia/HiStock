import { NotFoundException } from '@nestjs/common';
import { ContactsService } from './contacts.service';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { TenantContext } from '../organizations/tenant-context';

const tenant: TenantContext = {
  organizationId: '11111111-1111-4111-8111-111111111111',
  membershipId: '22222222-2222-4222-8222-222222222222',
  roleId: '33333333-3333-4333-8333-333333333333',
  roleName: 'OWNER',
  permissions: [],
};

describe('ContactsService tenant isolation', () => {
  it('scopes directory reads to the active organization', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = {
      businessContact: { findMany, count },
      $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
    } as unknown as PrismaService;
    await new ContactsService(prisma).list(tenant, { offset: 0, limit: 25 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: tenant.organizationId }),
      }),
    );
    expect(count).toHaveBeenCalledWith({
      where: expect.objectContaining({ organizationId: tenant.organizationId }),
    });
  });

  it('does not return another tenant contact by id', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { businessContact: { findFirst } } as unknown as PrismaService;
    await expect(new ContactsService(prisma).get(tenant, 'foreign-id')).rejects.toThrow(
      NotFoundException,
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: tenant.organizationId, id: 'foreign-id' },
      }),
    );
  });
});
