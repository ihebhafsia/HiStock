import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from 'argon2';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { AuthEmailQueueService } from '../src/modules/auth/auth-email-queue.service';

describe('Phase 4 catalog tenant isolation (PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const users: string[] = [];
  const organizations: string[] = [];
  const suffix = randomUUID().slice(0, 8);
  const password = 'Correct horse battery staple! Catalog';
  const server = () => app.getHttpServer() as Server;
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthEmailQueueService)
      .useValue({ enqueue: jest.fn().mockResolvedValue(undefined) })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({ forbidNonWhitelisted: true, transform: true, whitelist: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  }, 120_000);

  afterAll(async () => {
    if (!prisma) return;
    await prisma.productVariant.deleteMany({ where: { organizationId: { in: organizations } } });
    await prisma.product.deleteMany({ where: { organizationId: { in: organizations } } });
    await prisma.category.deleteMany({ where: { organizationId: { in: organizations } } });
    await prisma.auditLog.deleteMany({ where: { organizationId: { in: organizations } } });
    await prisma.organizationMembership.deleteMany({
      where: { organizationId: { in: organizations } },
    });
    await prisma.rolePermission.deleteMany({
      where: { role: { organizationId: { in: organizations } } },
    });
    await prisma.role.deleteMany({ where: { organizationId: { in: organizations } } });
    await prisma.organization.deleteMany({ where: { id: { in: organizations } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await app.close();
  }, 120_000);

  async function owner(label: string) {
    const email = `${label}-${suffix}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        fullName: label,
        passwordHash: await hash(password),
        emailVerifiedAt: new Date(),
      },
    });
    users.push(user.id);
    const login = await request(server())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    const token = login.body.accessToken as string;
    const org = await request(server())
      .post('/api/v1/organizations')
      .set(auth(token))
      .send({ name: label, slug: `${label}-${suffix}` })
      .expect(201);
    const organizationId = org.body.id as string;
    organizations.push(organizationId);
    return { token, organizationId };
  }

  it('creates category/product atomically, isolates tenants, enforces SKU and archive', async () => {
    const alice = await owner('catalog-alice');
    const bob = await owner('catalog-bob');
    const a = `/api/v1/organizations/${alice.organizationId}`;
    const b = `/api/v1/organizations/${bob.organizationId}`;
    const category = await request(server())
      .post(`${a}/categories`)
      .set(auth(alice.token))
      .send({ name: 'Food', slug: 'food' })
      .expect(201);
    const child = await request(server())
      .post(`${a}/categories`)
      .set(auth(alice.token))
      .send({ name: 'Coffee beans', slug: 'coffee-beans', parentId: category.body.id as string })
      .expect(201);
    await request(server())
      .patch(`${a}/categories/${category.body.id as string}`)
      .set(auth(alice.token))
      .send({ parentId: child.body.id as string })
      .expect(400);
    await request(server())
      .delete(`${a}/categories/${category.body.id as string}`)
      .set(auth(alice.token))
      .expect(409);
    const unit = '00000000-0000-4000-8000-000000000001';
    const payload = {
      name: 'Coffee',
      productType: 'SIMPLE',
      status: 'ACTIVE',
      baseUnitId: unit,
      trackInventory: true,
      categoryId: category.body.id as string,
      variant: {
        sku: 'COF-1',
        barcode: '12345678',
        name: 'Default',
        salePrice: '12.345',
        referenceCost: '3.100',
      },
    };
    const created = await request(server())
      .post(`${a}/products`)
      .set(auth(alice.token))
      .send(payload)
      .expect(201);
    const id = created.body.id as string;
    expect(created.body.variants[0].salePrice).toBe('12.345');
    await request(server())
      .post(`${b}/products`)
      .set(auth(bob.token))
      .send({ ...payload, variant: { ...payload.variant, sku: 'BOB-1' } })
      .expect(400);
    await request(server())
      .post(`${a}/products`)
      .set(auth(alice.token))
      .send({ ...payload, variant: { ...payload.variant, sku: 'BAD-PRICE', salePrice: '-1' } })
      .expect(400);
    await request(server())
      .post(`${a}/products`)
      .set(auth(alice.token))
      .send({ ...payload, variant: { ...payload.variant, sku: 'OTHER-SKU' } })
      .expect(409);
    await request(server())
      .post(`${a}/products`)
      .set(auth(alice.token))
      .send({ ...payload, name: 'Duplicate' })
      .expect(409);
    expect(await prisma.product.count({ where: { organizationId: alice.organizationId } })).toBe(1);
    await request(server()).get(`${b}/products/${id}`).set(auth(bob.token)).expect(404);
    await request(server()).get(`${a}/products/${id}`).set(auth(bob.token)).expect(403);
    await request(server())
      .patch(`${a}/categories/${category.body.id as string}`)
      .set(auth(bob.token))
      .send({ name: 'Stolen' })
      .expect(403);
    await request(server())
      .get(`${a}/products/barcode/12345678`)
      .set(auth(alice.token))
      .expect(200);
    await request(server()).delete(`${a}/products/${id}`).set(auth(alice.token)).expect(200);
    await request(server())
      .get(`${a}/products/barcode/12345678`)
      .set(auth(alice.token))
      .expect(404);
    await request(server()).post(`${a}/products/${id}/restore`).set(auth(alice.token)).expect(201);
    const cashier = await prisma.role.findUniqueOrThrow({
      where: { organizationId_name: { organizationId: bob.organizationId, name: 'CASHIER' } },
    });
    await prisma.organizationMembership.updateMany({
      where: { organizationId: bob.organizationId },
      data: { roleId: cashier.id },
    });
    await request(server()).get(`${b}/products`).set(auth(bob.token)).expect(200);
    await request(server()).post(`${b}/products`).set(auth(bob.token)).send(payload).expect(403);
  }, 120_000);
});
