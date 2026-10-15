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

describe('Phase 8 purchasing (isolated PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let organizationId: string;
  let token: string;
  const suffix = randomUUID().slice(0, 8);
  const password = 'Correct horse battery staple! Purchasing';
  const server = () => app.getHttpServer() as Server;
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const base = () => `/api/v1/organizations/${organizationId}`;

  beforeAll(async () => {
    if (!new URL(process.env.DATABASE_URL ?? '').pathname.startsWith('/histock_phase8_test_')) {
      throw new Error('This integration test requires the isolated Phase 8 test database');
    }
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
    const email = `purchase-${suffix}@example.test`;
    await prisma.user.create({
      data: {
        email,
        fullName: 'Purchase Test',
        passwordHash: await hash(password),
        emailVerifiedAt: new Date(),
      },
    });
    const login = await request(server())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    token = login.body.accessToken as string;
    const org = await request(server())
      .post('/api/v1/organizations')
      .set(auth())
      .send({ name: 'Purchase Test', slug: `purchase-${suffix}` })
      .expect(201);
    organizationId = org.body.id as string;
  }, 120_000);

  afterAll(async () => {
    if (app) await app.close();
  }, 120_000);

  it('creates a draft without stock, then posts only accepted goods once', async () => {
    const supplier = await request(server())
      .post(`${base()}/contacts`)
      .set(auth())
      .send({ type: 'COMPANY', displayName: 'Test Supplier', roles: ['SUPPLIER'] })
      .expect(201);
    const product = await request(server())
      .post(`${base()}/products`)
      .set(auth())
      .send({
        name: 'Purchased item',
        productType: 'SIMPLE',
        status: 'ACTIVE',
        baseUnitId: '00000000-0000-4000-8000-000000000001',
        trackInventory: true,
        variant: {
          sku: `PUR-${suffix}`,
          name: 'Default',
          salePrice: '10.000',
          referenceCost: '3.000',
        },
      })
      .expect(201);
    const variantId = product.body.variants[0].id as string;
    const location = await prisma.stockLocation.create({
      data: { organizationId, code: 'PURCHASE', name: 'Purchase Test Location', isDefault: true },
    });
    const order = await request(server())
      .post(`${base()}/purchase-orders`)
      .set(auth())
      .send({
        supplierId: supplier.body.id,
        stockLocationId: location.id,
        items: [{ variantId, orderedQuantity: '5', unitCost: '2.000' }],
      })
      .expect(201);
    const orderId = order.body.id as string;
    const itemId = order.body.items[0].id as string;
    expect(
      await prisma.stockBalance.count({ where: { organizationId, productVariantId: variantId } }),
    ).toBe(0);
    await request(server())
      .post(`${base()}/purchase-orders/${orderId}/submit`)
      .set(auth())
      .expect(201);
    await request(server())
      .post(`${base()}/purchase-orders/${orderId}/approve`)
      .set(auth())
      .send({})
      .expect(201);
    await request(server())
      .post(`${base()}/purchase-orders/${orderId}/mark-ordered`)
      .set(auth())
      .expect(201);
    const payload = {
      purchaseOrderId: orderId,
      items: [
        {
          purchaseOrderItemId: itemId,
          receivedQuantity: '3',
          acceptedQuantity: '2',
          rejectedQuantity: '1',
          rejectionReason: 'Damaged packaging',
        },
      ],
    };
    const sendReceipt = () =>
      request(server())
        .post(`${base()}/goods-receipts`)
        .set(auth())
        .set('Idempotency-Key', `receipt-${suffix}`)
        .send(payload);
    const receipt = await sendReceipt().expect(201);
    expect((await sendReceipt().expect(201)).body.id).toBe(receipt.body.id);
    const balance = await prisma.stockBalance.findFirstOrThrow({
      where: { organizationId, productVariantId: variantId },
    });
    expect(balance.quantity.toString()).toBe('2');
    expect(
      await prisma.stockMovement.count({
        where: { organizationId, productVariantId: variantId, movementType: 'PURCHASE_RECEIPT' },
      }),
    ).toBe(1);
    expect((await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: orderId } })).status).toBe(
      'PARTIALLY_RECEIVED',
    );
    await request(server())
      .post(`${base()}/goods-receipts`)
      .set(auth())
      .set('Idempotency-Key', `over-${suffix}`)
      .send({
        purchaseOrderId: orderId,
        items: [
          {
            purchaseOrderItemId: itemId,
            receivedQuantity: '4',
            acceptedQuantity: '4',
            rejectedQuantity: '0',
          },
        ],
      })
      .expect(409);
    expect(
      (
        await prisma.stockBalance.findFirstOrThrow({
          where: { organizationId, productVariantId: variantId },
        })
      ).quantity.toString(),
    ).toBe('2');
    const concurrentPayload = {
      purchaseOrderId: orderId,
      items: [
        {
          purchaseOrderItemId: itemId,
          receivedQuantity: '2',
          acceptedQuantity: '2',
          rejectedQuantity: '0',
        },
      ],
    };
    const [first, second] = await Promise.all([
      request(server())
        .post(`${base()}/goods-receipts`)
        .set(auth())
        .set('Idempotency-Key', `concurrent-a-${suffix}`)
        .send(concurrentPayload),
      request(server())
        .post(`${base()}/goods-receipts`)
        .set(auth())
        .set('Idempotency-Key', `concurrent-b-${suffix}`)
        .send(concurrentPayload),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect(
      (
        await prisma.stockBalance.findFirstOrThrow({
          where: { organizationId, productVariantId: variantId },
        })
      ).quantity.toString(),
    ).toBe('4');
  }, 120_000);
});
