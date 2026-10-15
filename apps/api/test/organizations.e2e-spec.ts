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
import type { AuthEmailPayload } from '../src/modules/auth/auth.types';

function pageItems<T>(response: { body: unknown }): T[] {
  const body = response.body;
  if (typeof body === 'object' && body !== null && 'items' in body && Array.isArray(body.items)) {
    return body.items as T[];
  }
  throw new Error('Expected a paginated response');
}

describe('Phase 3 tenant isolation and permissions (PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const emailQueue = {
    enqueue: jest.fn<Promise<void>, [AuthEmailPayload]>().mockResolvedValue(undefined),
  };
  const userIds: string[] = [];
  const organizationIds: string[] = [];
  const suffix = randomUUID().slice(0, 8);
  const password = 'Correct horse battery staple! Phase3';
  const server = () => app.getHttpServer() as Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthEmailQueueService)
      .useValue(emailQueue)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({ forbidNonWhitelisted: true, transform: true, whitelist: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (organizationIds.length) {
      await prisma.organizationInvitation.deleteMany({
        where: { organizationId: { in: organizationIds } },
      });
      await prisma.organizationMembership.deleteMany({
        where: { organizationId: { in: organizationIds } },
      });
      await prisma.auditLog.deleteMany({ where: { organizationId: { in: organizationIds } } });
      await prisma.rolePermission.deleteMany({
        where: { role: { organizationId: { in: organizationIds } } },
      });
      await prisma.role.deleteMany({ where: { organizationId: { in: organizationIds } } });
      await prisma.organization.deleteMany({ where: { id: { in: organizationIds } } });
    }
    if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
  });

  async function user(label: string) {
    const email = `${label}-${suffix}@example.test`;
    const record = await prisma.user.create({
      data: {
        email,
        fullName: label,
        passwordHash: await hash(password),
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(record.id);
    const login = await request(server())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    return { id: record.id, email, token: login.body.accessToken as string };
  }

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('creates isolated organizations, assigns OWNER, and lists only memberships', async () => {
    const alice = await user('alice');
    const bob = await user('bob');
    const first = await request(server())
      .post('/api/v1/organizations')
      .set(auth(alice.token))
      .send({ name: 'Alice Shop', slug: `alice-shop-${suffix}` })
      .expect(201);
    const second = await request(server())
      .post('/api/v1/organizations')
      .set(auth(bob.token))
      .send({ name: 'Bob Shop', slug: `bob-shop-${suffix}` })
      .expect(201);
    organizationIds.push(first.body.id as string, second.body.id as string);
    const membership = await prisma.organizationMembership.findUniqueOrThrow({
      where: {
        organizationId_userId: { organizationId: first.body.id as string, userId: alice.id },
      },
      include: { role: true },
    });
    expect(membership.role.name).toBe('OWNER');
    const aliceList = await request(server())
      .get('/api/v1/organizations')
      .set(auth(alice.token))
      .expect(200);
    expect(pageItems<{ id: string }>(aliceList).map((item) => item.id)).toEqual([first.body.id]);
    await request(server())
      .get(`/api/v1/organizations/${second.body.id as string}`)
      .set(auth(alice.token))
      .expect(403);
    await request(server())
      .get(`/api/v1/organizations/${second.body.id as string}/members`)
      .set(auth(alice.token))
      .expect(403);
    await request(server())
      .patch(`/api/v1/organizations/${second.body.id as string}`)
      .set(auth(alice.token))
      .send({ name: 'Stolen' })
      .expect(403);
    const audit = await request(server())
      .get(`/api/v1/organizations/${first.body.id as string}/audit-logs`)
      .set(auth(alice.token))
      .expect(200);
    expect(pageItems<{ action: string }>(audit)[0].action).toBe('organization.created');
  });

  it('invites the matching user once, blocks cashier settings, and revokes removed access immediately', async () => {
    const owner = await user('team-owner');
    const employee = await user('team-employee');
    const created = await request(server())
      .post('/api/v1/organizations')
      .set(auth(owner.token))
      .send({ name: 'Team Shop', slug: `team-shop-${suffix}` })
      .expect(201);
    const organizationId = created.body.id as string;
    organizationIds.push(organizationId);
    const roles = await request(server())
      .get(`/api/v1/organizations/${organizationId}/roles`)
      .set(auth(owner.token))
      .expect(200);
    const cashier = pageItems<{ id: string; name: string }>(roles).find(
      (role) => role.name === 'CASHIER',
    ) as {
      id: string;
    };
    const invite = await request(server())
      .post(`/api/v1/organizations/${organizationId}/invitations`)
      .set(auth(owner.token))
      .send({ email: employee.email, roleId: cashier.id })
      .expect(201);
    expect(invite.body).not.toHaveProperty('tokenHash');
    const mail = emailQueue.enqueue.mock.calls.at(-1)?.[0];
    const token = new URL(mail!.text.split('Accept your invitation: ')[1]).searchParams.get(
      'token',
    );
    expect(token).toBeTruthy();
    await request(server())
      .post('/api/v1/invitations/accept')
      .set(auth(employee.token))
      .send({ token })
      .expect(201);
    await request(server())
      .post('/api/v1/invitations/accept')
      .set(auth(employee.token))
      .send({ token })
      .expect(409);
    await request(server())
      .patch(`/api/v1/organizations/${organizationId}`)
      .set(auth(employee.token))
      .send({ name: 'Forbidden' })
      .expect(403);
    await request(server())
      .get(`/api/v1/organizations/${organizationId}`)
      .set(auth(employee.token))
      .expect(200);
    const membership = await prisma.organizationMembership.findUniqueOrThrow({
      where: { organizationId_userId: { organizationId, userId: employee.id } },
    });
    await request(server())
      .delete(`/api/v1/organizations/${organizationId}/members/${membership.id}`)
      .set(auth(owner.token))
      .expect(200);
    await request(server())
      .get(`/api/v1/organizations/${organizationId}`)
      .set(auth(employee.token))
      .expect(403);
    const ownerMembership = await prisma.organizationMembership.findUniqueOrThrow({
      where: { organizationId_userId: { organizationId, userId: owner.id } },
    });
    await request(server())
      .delete(`/api/v1/organizations/${organizationId}/members/${ownerMembership.id}`)
      .set(auth(owner.token))
      .expect(403);
  });

  it('rejects invitation acceptance from a different email', async () => {
    const owner = await user('mail-owner');
    const employee = await user('mail-recipient');
    const stranger = await user('mail-stranger');
    const created = await request(server())
      .post('/api/v1/organizations')
      .set(auth(owner.token))
      .send({ name: 'Mail Shop', slug: `mail-shop-${suffix}` })
      .expect(201);
    const organizationId = created.body.id as string;
    organizationIds.push(organizationId);
    const roles = await request(server())
      .get(`/api/v1/organizations/${organizationId}/roles`)
      .set(auth(owner.token))
      .expect(200);
    const viewer = pageItems<{ id: string; name: string }>(roles).find(
      (role) => role.name === 'VIEWER',
    ) as {
      id: string;
    };
    const pending = await request(server())
      .post(`/api/v1/organizations/${organizationId}/invitations`)
      .set(auth(owner.token))
      .send({ email: employee.email, roleId: viewer.id })
      .expect(201);
    const oldToken = new URL(
      emailQueue.enqueue.mock.calls.at(-1)![0].text.split('Accept your invitation: ')[1],
    ).searchParams.get('token');
    await request(server())
      .post(
        `/api/v1/organizations/${organizationId}/invitations/${pending.body.id as string}/resend`,
      )
      .set(auth(owner.token))
      .expect(201);
    const token = new URL(
      emailQueue.enqueue.mock.calls.at(-1)![0].text.split('Accept your invitation: ')[1],
    ).searchParams.get('token');
    await request(server())
      .post('/api/v1/invitations/accept')
      .set(auth(employee.token))
      .send({ token: oldToken })
      .expect(409);
    await request(server())
      .post('/api/v1/invitations/accept')
      .set(auth(stranger.token))
      .send({ token })
      .expect(403);
    await request(server())
      .post('/api/v1/invitations/accept')
      .set(auth(employee.token))
      .send({ token })
      .expect(201);
  });

  it('keeps two organizations isolated when a membership role changes', async () => {
    const owner = await user('multi-owner');
    const employee = await user('multi-employee');
    const ids: string[] = [];
    for (const label of ['north', 'south']) {
      const created = await request(server())
        .post('/api/v1/organizations')
        .set(auth(owner.token))
        .send({ name: `${label} Shop`, slug: `${label}-${suffix}` })
        .expect(201);
      const id = created.body.id as string;
      ids.push(id);
      organizationIds.push(id);
      const roles = await request(server())
        .get(`/api/v1/organizations/${id}/roles`)
        .set(auth(owner.token))
        .expect(200);
      const manager = pageItems<{ id: string; name: string }>(roles).find(
        (role) => role.name === 'MANAGER',
      ) as { id: string };
      await request(server())
        .post(`/api/v1/organizations/${id}/invitations`)
        .set(auth(owner.token))
        .send({ email: employee.email, roleId: manager.id })
        .expect(201);
      const token = new URL(
        emailQueue.enqueue.mock.calls.at(-1)![0].text.split('Accept your invitation: ')[1],
      ).searchParams.get('token');
      await request(server())
        .post('/api/v1/invitations/accept')
        .set(auth(employee.token))
        .send({ token })
        .expect(201);
    }
    const list = await request(server())
      .get('/api/v1/organizations')
      .set(auth(employee.token))
      .expect(200);
    expect(new Set(pageItems<{ id: string }>(list).map((item) => item.id))).toEqual(new Set(ids));
    await request(server())
      .get(`/api/v1/organizations/${ids[0]}/members`)
      .set(auth(employee.token))
      .expect(200);
    await request(server())
      .get(`/api/v1/organizations/${ids[1]}/members`)
      .set(auth(employee.token))
      .expect(200);
    const roles = await request(server())
      .get(`/api/v1/organizations/${ids[0]}/roles`)
      .set(auth(owner.token))
      .expect(200);
    const cashier = pageItems<{ id: string; name: string }>(roles).find(
      (role) => role.name === 'CASHIER',
    ) as {
      id: string;
    };
    const member = await prisma.organizationMembership.findUniqueOrThrow({
      where: { organizationId_userId: { organizationId: ids[0], userId: employee.id } },
    });
    await request(server())
      .patch(`/api/v1/organizations/${ids[0]}/members/${member.id}`)
      .set(auth(owner.token))
      .send({ roleId: cashier.id })
      .expect(200);
    await request(server())
      .get(`/api/v1/organizations/${ids[0]}/members`)
      .set(auth(employee.token))
      .expect(403);
    await request(server())
      .get(`/api/v1/organizations/${ids[1]}/members`)
      .set(auth(employee.token))
      .expect(200);
    await request(server())
      .patch(`/api/v1/organizations/${ids[0]}/members/${member.id}`)
      .set(auth(owner.token))
      .send({ status: 'SUSPENDED' })
      .expect(200);
    await request(server())
      .get(`/api/v1/organizations/${ids[0]}`)
      .set(auth(employee.token))
      .expect(403);
    await request(server())
      .get(`/api/v1/organizations/${ids[1]}`)
      .set(auth(employee.token))
      .expect(200);
  });

  it('does not let an administrator remove the owner or assign OWNER', async () => {
    const owner = await user('security-owner');
    const administrator = await user('security-admin');
    const created = await request(server())
      .post('/api/v1/organizations')
      .set(auth(owner.token))
      .send({ name: 'Security Shop', slug: `security-${suffix}` })
      .expect(201);
    const id = created.body.id as string;
    organizationIds.push(id);
    const roles = await request(server())
      .get(`/api/v1/organizations/${id}/roles`)
      .set(auth(owner.token))
      .expect(200);
    const adminRole = pageItems<{ id: string; name: string }>(roles).find(
      (role) => role.name === 'ADMIN',
    ) as {
      id: string;
    };
    const ownerRole = pageItems<{ id: string; name: string }>(roles).find(
      (role) => role.name === 'OWNER',
    ) as {
      id: string;
    };
    await request(server())
      .post(`/api/v1/organizations/${id}/invitations`)
      .set(auth(owner.token))
      .send({ email: administrator.email, roleId: adminRole.id })
      .expect(201);
    const token = new URL(
      emailQueue.enqueue.mock.calls.at(-1)![0].text.split('Accept your invitation: ')[1],
    ).searchParams.get('token');
    await request(server())
      .post('/api/v1/invitations/accept')
      .set(auth(administrator.token))
      .send({ token })
      .expect(201);
    const ownerMember = await prisma.organizationMembership.findUniqueOrThrow({
      where: { organizationId_userId: { organizationId: id, userId: owner.id } },
    });
    await request(server())
      .delete(`/api/v1/organizations/${id}/members/${ownerMember.id}`)
      .set(auth(administrator.token))
      .expect(403);
    await request(server())
      .patch(`/api/v1/organizations/${id}/members/${ownerMember.id}`)
      .set(auth(administrator.token))
      .send({ roleId: adminRole.id })
      .expect(403);
    await request(server())
      .post(`/api/v1/organizations/${id}/invitations`)
      .set(auth(administrator.token))
      .send({ email: `third-${suffix}@example.test`, roleId: ownerRole.id })
      .expect(403);
  });

  it('accepts a token only once even under concurrent requests', async () => {
    const owner = await user('concurrent-owner');
    const employee = await user('concurrent-employee');
    const created = await request(server())
      .post('/api/v1/organizations')
      .set(auth(owner.token))
      .send({ name: 'Concurrent Shop', slug: `concurrent-${suffix}` })
      .expect(201);
    const id = created.body.id as string;
    organizationIds.push(id);
    const roles = await request(server())
      .get(`/api/v1/organizations/${id}/roles`)
      .set(auth(owner.token))
      .expect(200);
    const viewer = pageItems<{ id: string; name: string }>(roles).find(
      (role) => role.name === 'VIEWER',
    ) as {
      id: string;
    };
    await request(server())
      .post(`/api/v1/organizations/${id}/invitations`)
      .set(auth(owner.token))
      .send({ email: employee.email, roleId: viewer.id })
      .expect(201);
    const token = new URL(
      emailQueue.enqueue.mock.calls.at(-1)![0].text.split('Accept your invitation: ')[1],
    ).searchParams.get('token');
    const responses = await Promise.all(
      [0, 1].map(() =>
        request(server())
          .post('/api/v1/invitations/accept')
          .set(auth(employee.token))
          .send({ token }),
      ),
    );
    expect(responses.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(
      await prisma.organizationMembership.count({
        where: { organizationId: id, userId: employee.id },
      }),
    ).toBe(1);
  });

  it('serializes ownership transfers and never leaves an organization ownerless', async () => {
    const owner = await user('transfer-owner');
    const employee = await user('transfer-employee');
    const created = await request(server())
      .post('/api/v1/organizations')
      .set(auth(owner.token))
      .send({ name: 'Transfer Shop', slug: `transfer-${suffix}` })
      .expect(201);
    const id = created.body.id as string;
    organizationIds.push(id);
    const roles = await request(server())
      .get(`/api/v1/organizations/${id}/roles`)
      .set(auth(owner.token))
      .expect(200);
    const viewer = pageItems<{ id: string; name: string }>(roles).find(
      (role) => role.name === 'VIEWER',
    ) as {
      id: string;
    };
    await request(server())
      .post(`/api/v1/organizations/${id}/invitations`)
      .set(auth(owner.token))
      .send({ email: employee.email, roleId: viewer.id })
      .expect(201);
    const token = new URL(
      emailQueue.enqueue.mock.calls.at(-1)![0].text.split('Accept your invitation: ')[1],
    ).searchParams.get('token');
    await request(server())
      .post('/api/v1/invitations/accept')
      .set(auth(employee.token))
      .send({ token })
      .expect(201);
    const employeeMember = await prisma.organizationMembership.findUniqueOrThrow({
      where: { organizationId_userId: { organizationId: id, userId: employee.id } },
    });
    const attempts = await Promise.all(
      [0, 1].map(() =>
        request(server())
          .post(`/api/v1/organizations/${id}/transfer-ownership`)
          .set(auth(owner.token))
          .send({ memberId: employeeMember.id }),
      ),
    );
    expect(attempts.map((result) => result.status).sort()).toEqual([201, 403]);
    expect(
      await prisma.organizationMembership.count({
        where: { organizationId: id, status: 'ACTIVE', role: { name: 'OWNER' } },
      }),
    ).toBe(1);
    await request(server())
      .get(`/api/v1/organizations/${id}`)
      .set(auth(employee.token))
      .expect(200);
  });
});
