import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { AuthEmailQueueService } from '../auth/auth-email-queue.service';
import type { TenantContext } from './tenant-context';
import {
  PERMISSIONS,
  ROLE_DESCRIPTIONS,
  ROLE_PERMISSIONS,
  type DefaultRole,
  type PermissionKey,
} from './permissions';
import type {
  AcceptInvitationDto,
  CreateOrganizationDto,
  InviteMemberDto,
  PageDto,
  TransferOwnershipDto,
  UpdateMemberDto,
  UpdateOrganizationDto,
} from './organization.dto';

const roleNames = Object.keys(ROLE_PERMISSIONS) as DefaultRole[];
const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailQueue: AuthEmailQueueService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}

  async create(userId: string, dto: CreateOrganizationDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
          data: { ...dto, createdById: userId },
        });
        await tx.permission.createMany({
          data: PERMISSIONS.map((key) => ({ key, module: key.split('.')[0], description: key })),
          skipDuplicates: true,
        });
        const permissions = await tx.permission.findMany({ select: { id: true, key: true } });
        const idByKey = new Map(permissions.map((permission) => [permission.key, permission.id]));
        for (const name of roleNames) {
          const role = await tx.role.create({
            data: { organizationId: organization.id, name, description: ROLE_DESCRIPTIONS[name] },
          });
          await tx.rolePermission.createMany({
            data: ROLE_PERMISSIONS[name].map((key) => ({
              roleId: role.id,
              permissionId: idByKey.get(key)!,
            })),
          });
          if (name === 'OWNER') {
            await tx.organizationMembership.create({
              data: { organizationId: organization.id, userId, roleId: role.id },
            });
          }
        }
        await tx.auditLog.create({
          data: {
            organizationId: organization.id,
            actorId: userId,
            action: 'organization.created',
            entityType: 'organization',
            entityId: organization.id,
          },
        });
        return organization;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Organization slug is already in use');
      }
      throw error;
    }
  }

  async list(userId: string) {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: { userId, status: 'ACTIVE', organization: { status: 'ACTIVE', deletedAt: null } },
      select: { id: true, status: true, role: { select: { name: true } }, organization: true },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: memberships.map((membership) => ({
        ...membership.organization,
        membershipId: membership.id,
        role: membership.role.name,
      })),
    };
  }

  async get(tenant: TenantContext) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: tenant.organizationId },
    });
    if (!organization) throw new NotFoundException('Organization not found');
    return { ...organization, role: tenant.roleName, permissions: tenant.permissions };
  }

  async update(tenant: TenantContext, actorId: string, dto: UpdateOrganizationDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockOrganization(tx, tenant.organizationId);
      await this.assertActorPermission(tx, tenant, actorId, 'organization.update');
      const organization = await tx.organization.update({
        where: { id: tenant.organizationId },
        data: dto,
      });
      await tx.auditLog.create({
        data: {
          organizationId: tenant.organizationId,
          actorId,
          action: 'organization.updated',
          entityType: 'organization',
          entityId: tenant.organizationId,
          metadata: { changedFields: Object.keys(dto) },
        },
      });
      return organization;
    });
  }

  async members(tenant: TenantContext, page: PageDto) {
    const where = { organizationId: tenant.organizationId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.organizationMembership.findMany({
        where,
        skip: page.offset,
        take: page.limit,
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          status: true,
          joinedAt: true,
          user: { select: { id: true, email: true, fullName: true } },
          role: { select: { id: true, name: true } },
        },
      }),
      this.prisma.organizationMembership.count({ where }),
    ]);
    return { items, total, limit: page.limit, offset: page.offset };
  }

  async roles(tenant: TenantContext) {
    return {
      items: await this.prisma.role.findMany({
        where: { organizationId: tenant.organizationId },
        select: {
          id: true,
          name: true,
          description: true,
          isSystem: true,
          permissions: { select: { permission: { select: { key: true } } } },
        },
        orderBy: { name: 'asc' },
      }),
    };
  }

  async permissions() {
    return { items: await this.prisma.permission.findMany({ orderBy: { key: 'asc' } }) };
  }

  private async lockOrganization(tx: Prisma.TransactionClient, organizationId: string) {
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId}::uuid FOR UPDATE`;
  }

  private async assertActorPermission(
    tx: Prisma.TransactionClient,
    tenant: TenantContext,
    actorId: string,
    permission: PermissionKey,
  ): Promise<string> {
    const membership = await tx.organizationMembership.findFirst({
      where: {
        id: tenant.membershipId,
        organizationId: tenant.organizationId,
        userId: actorId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE', deletedAt: null },
      },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (
      !membership ||
      !membership.role.permissions.some((entry) => entry.permission.key === permission)
    )
      throw new ForbiddenException('Organization permission changed');
    return membership.role.name;
  }

  private async roleForAssignment(
    tx: Prisma.TransactionClient,
    tenant: TenantContext,
    roleId: string,
    actorRoleName: string,
  ) {
    const role = await tx.role.findFirst({
      where: { id: roleId, organizationId: tenant.organizationId },
    });
    if (!role) throw new NotFoundException('Role not found in organization');
    if (role.name === 'OWNER')
      throw new ForbiddenException('Use ownership transfer to assign the owner role');
    if (actorRoleName !== 'OWNER' && (role.name === 'ADMIN' || role.name === 'OWNER')) {
      throw new ForbiddenException('Cannot assign a role above your authority');
    }
    return role;
  }

  async updateMember(
    tenant: TenantContext,
    actorId: string,
    memberId: string,
    dto: UpdateMemberDto,
  ) {
    if (!dto.roleId && !dto.status) throw new ConflictException('No membership change requested');
    return this.prisma.$transaction(async (tx) => {
      await this.lockOrganization(tx, tenant.organizationId);
      const actorRole = await this.assertActorPermission(tx, tenant, actorId, 'members.update');
      const member = await tx.organizationMembership.findFirst({
        where: { id: memberId, organizationId: tenant.organizationId },
        include: { role: true },
      });
      if (!member) throw new NotFoundException('Member not found');
      if (member.userId === actorId)
        throw new ForbiddenException('Cannot change your own membership');
      if (member.role.name === 'OWNER') {
        if (actorRole !== 'OWNER')
          throw new ForbiddenException('Only an owner can change another owner');
        const ownerCount = await tx.organizationMembership.count({
          where: {
            organizationId: tenant.organizationId,
            status: 'ACTIVE',
            role: { name: 'OWNER' },
          },
        });
        if (ownerCount <= 1 && (dto.roleId || dto.status === 'SUSPENDED'))
          throw new ForbiddenException('The final owner cannot be demoted or suspended');
      }
      const role = dto.roleId
        ? await this.roleForAssignment(tx, tenant, dto.roleId, actorRole)
        : undefined;
      const updated = await tx.organizationMembership.update({
        where: { id: member.id },
        data: {
          ...(role ? { roleId: role.id } : {}),
          ...(dto.status ? { status: dto.status } : {}),
        },
        select: { id: true, status: true, roleId: true },
      });
      await tx.auditLog.create({
        data: {
          organizationId: tenant.organizationId,
          actorId,
          action: dto.status === 'SUSPENDED' ? 'member.suspended' : 'member.updated',
          entityType: 'membership',
          entityId: member.id,
          metadata: { changedFields: Object.keys(dto) },
        },
      });
      return updated;
    });
  }

  async removeMember(tenant: TenantContext, actorId: string, memberId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockOrganization(tx, tenant.organizationId);
      const actorRole = await this.assertActorPermission(tx, tenant, actorId, 'members.remove');
      const member = await tx.organizationMembership.findFirst({
        where: { id: memberId, organizationId: tenant.organizationId },
        include: { role: true },
      });
      if (!member) throw new NotFoundException('Member not found');
      if (member.userId === actorId)
        throw new ForbiddenException('Cannot remove your own membership');
      if (member.role.name === 'OWNER') {
        if (actorRole !== 'OWNER')
          throw new ForbiddenException('Only an owner can remove another owner');
        const ownerCount = await tx.organizationMembership.count({
          where: {
            organizationId: tenant.organizationId,
            status: 'ACTIVE',
            role: { name: 'OWNER' },
          },
        });
        if (ownerCount <= 1) throw new ForbiddenException('The final owner cannot be removed');
      }
      await tx.organizationMembership.delete({ where: { id: member.id } });
      await tx.auditLog.create({
        data: {
          organizationId: tenant.organizationId,
          actorId,
          action: 'member.removed',
          entityType: 'membership',
          entityId: member.id,
        },
      });
      return { removed: true };
    });
  }

  async transferOwnership(tenant: TenantContext, actorId: string, dto: TransferOwnershipDto) {
    if (tenant.roleName !== 'OWNER')
      throw new ForbiddenException('Only an owner can transfer ownership');
    return this.prisma.$transaction(async (tx) => {
      await this.lockOrganization(tx, tenant.organizationId);
      const actorRole = await this.assertActorPermission(tx, tenant, actorId, 'members.update');
      if (actorRole !== 'OWNER')
        throw new ForbiddenException('Only an owner can transfer ownership');
      const target = await tx.organizationMembership.findFirst({
        where: { id: dto.memberId, organizationId: tenant.organizationId, status: 'ACTIVE' },
      });
      if (!target || target.userId === actorId)
        throw new ConflictException('Choose another active member');
      const roles = await tx.role.findMany({
        where: { organizationId: tenant.organizationId, name: { in: ['OWNER', 'ADMIN'] } },
      });
      const owner = roles.find((role) => role.name === 'OWNER')!;
      const admin = roles.find((role) => role.name === 'ADMIN')!;
      await tx.organizationMembership.update({
        where: { id: target.id },
        data: { roleId: owner.id },
      });
      await tx.organizationMembership.update({
        where: { id: tenant.membershipId },
        data: { roleId: admin.id },
      });
      await tx.auditLog.create({
        data: {
          organizationId: tenant.organizationId,
          actorId,
          action: 'ownership.transferred',
          entityType: 'membership',
          entityId: target.id,
        },
      });
      return { ownerMemberId: target.id };
    });
  }

  async invite(tenant: TenantContext, actorId: string, dto: InviteMemberDto) {
    await this.assertInvitationRate(tenant.organizationId, actorId);
    let invitation: {
      record: { id: string; email: string; roleId: string; status: string; expiresAt: Date };
      token: string;
    };
    try {
      invitation = await this.prisma.$transaction(async (tx) => {
        await this.lockOrganization(tx, tenant.organizationId);
        const actorRole = await this.assertActorPermission(tx, tenant, actorId, 'members.invite');
        await tx.organizationInvitation.updateMany({
          where: {
            organizationId: tenant.organizationId,
            email: dto.email,
            status: 'PENDING',
            expiresAt: { lte: new Date() },
          },
          data: { status: 'EXPIRED' },
        });
        const role = await this.roleForAssignment(tx, tenant, dto.roleId, actorRole);
        const existing = await tx.organizationMembership.findFirst({
          where: { organizationId: tenant.organizationId, user: { email: dto.email } },
        });
        if (existing) throw new ConflictException('User is already a member');
        const duplicate = await tx.organizationInvitation.findFirst({
          where: {
            organizationId: tenant.organizationId,
            email: dto.email,
            status: 'PENDING',
            expiresAt: { gt: new Date() },
          },
        });
        if (duplicate) throw new ConflictException('An active invitation already exists');
        const token = randomBytes(32).toString('base64url');
        const record = await tx.organizationInvitation.create({
          data: {
            organizationId: tenant.organizationId,
            email: dto.email,
            roleId: role.id,
            invitedById: actorId,
            tokenHash: hashToken(token),
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
        await tx.auditLog.create({
          data: {
            organizationId: tenant.organizationId,
            actorId,
            action: 'member.invited',
            entityType: 'invitation',
            entityId: record.id,
            metadata: { role: role.name },
          },
        });
        return { record, token };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('An active invitation already exists');
      throw error;
    }
    try {
      await this.sendInvitationEmail(dto.email, invitation.token);
    } catch {
      await this.prisma.$transaction(async (tx) => {
        await tx.organizationInvitation.updateMany({
          where: { id: invitation.record.id, status: 'PENDING' },
          data: { status: 'REVOKED' },
        });
        await tx.auditLog.create({
          data: {
            organizationId: tenant.organizationId,
            actorId,
            action: 'invitation.delivery_failed',
            entityType: 'invitation',
            entityId: invitation.record.id,
          },
        });
      });
      throw new ServiceUnavailableException('Invitation could not be queued');
    }
    return {
      id: invitation.record.id,
      email: invitation.record.email,
      roleId: invitation.record.roleId,
      status: invitation.record.status,
      expiresAt: invitation.record.expiresAt,
    };
  }

  async invitations(tenant: TenantContext, page: PageDto) {
    const where = { organizationId: tenant.organizationId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.organizationInvitation.findMany({
        where,
        skip: page.offset,
        take: page.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          status: true,
          expiresAt: true,
          createdAt: true,
          role: { select: { id: true, name: true } },
        },
      }),
      this.prisma.organizationInvitation.count({ where }),
    ]);
    return { items, total, limit: page.limit, offset: page.offset };
  }

  private async sendInvitationEmail(email: string, token: string): Promise<void> {
    const url = new URL('/invitations/accept', this.config.getOrThrow<string>('APP_PUBLIC_URL'));
    url.searchParams.set('token', token);
    await this.emailQueue.enqueue({
      to: email,
      subject: 'Join your HiStock team',
      text: `Accept your invitation: ${url.toString()}`,
      html: `<p>Accept your HiStock invitation:</p><p><a href="${url.toString()}">Join team</a></p>`,
    });
  }

  private async assertInvitationRate(organizationId: string, actorId: string): Promise<void> {
    const allowed = await this.redis.consumeFixedWindow(
      `organizations:invite:${organizationId}:${actorId}`,
      60_000,
      10,
    );
    if (!allowed)
      throw new HttpException(
        'Too many invitations. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }

  async resendInvitation(tenant: TenantContext, actorId: string, invitationId: string) {
    await this.assertInvitationRate(tenant.organizationId, actorId);
    const token = randomBytes(32).toString('base64url');
    const record = await this.prisma.$transaction(async (tx) => {
      await this.lockOrganization(tx, tenant.organizationId);
      const actorRole = await this.assertActorPermission(tx, tenant, actorId, 'members.invite');
      const invitation = await tx.organizationInvitation.findFirst({
        where: { id: invitationId, organizationId: tenant.organizationId, status: 'PENDING' },
        include: { role: true },
      });
      if (!invitation) throw new NotFoundException('Pending invitation not found');
      await this.roleForAssignment(tx, tenant, invitation.roleId, actorRole);
      const updated = await tx.organizationInvitation.update({
        where: { id: invitation.id },
        data: {
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId: tenant.organizationId,
          actorId,
          action: 'invitation.resent',
          entityType: 'invitation',
          entityId: invitation.id,
        },
      });
      return updated;
    });
    try {
      await this.sendInvitationEmail(record.email, token);
    } catch {
      await this.prisma.$transaction(async (tx) => {
        await tx.organizationInvitation.updateMany({
          where: { id: record.id, status: 'PENDING' },
          data: { status: 'REVOKED' },
        });
        await tx.auditLog.create({
          data: {
            organizationId: tenant.organizationId,
            actorId,
            action: 'invitation.delivery_failed',
            entityType: 'invitation',
            entityId: record.id,
          },
        });
      });
      throw new ServiceUnavailableException('Invitation could not be queued');
    }
    return {
      id: record.id,
      email: record.email,
      status: record.status,
      expiresAt: record.expiresAt,
    };
  }

  async revokeInvitation(tenant: TenantContext, actorId: string, invitationId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockOrganization(tx, tenant.organizationId);
      await this.assertActorPermission(tx, tenant, actorId, 'members.invite');
      const result = await tx.organizationInvitation.updateMany({
        where: { id: invitationId, organizationId: tenant.organizationId, status: 'PENDING' },
        data: { status: 'REVOKED' },
      });
      if (result.count !== 1) throw new NotFoundException('Pending invitation not found');
      await tx.auditLog.create({
        data: {
          organizationId: tenant.organizationId,
          actorId,
          action: 'invitation.revoked',
          entityType: 'invitation',
          entityId: invitationId,
        },
      });
      return { revoked: true };
    });
  }

  async acceptInvitation(userId: string, dto: AcceptInvitationDto) {
    const tokenHash = hashToken(dto.token);
    return this.prisma.$transaction(
      async (tx) => {
        const invitation = await tx.organizationInvitation.findUnique({
          where: { tokenHash },
          include: { organization: true, role: true },
        });
        if (
          !invitation ||
          invitation.status !== 'PENDING' ||
          invitation.expiresAt <= new Date() ||
          invitation.organization.status !== 'ACTIVE' ||
          invitation.organization.deletedAt
        )
          throw new ConflictException('Invitation is invalid or expired');
        const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
        if (!user || user.email.toLowerCase() !== invitation.email.toLowerCase())
          throw new ForbiddenException('Invitation email does not match account');
        if (invitation.role.name === 'OWNER')
          throw new ForbiddenException('Owner invitations are not permitted');
        const existing = await tx.organizationMembership.findUnique({
          where: { organizationId_userId: { organizationId: invitation.organizationId, userId } },
        });
        if (existing) throw new ConflictException('Already a member');
        const claimed = await tx.organizationInvitation.updateMany({
          where: { id: invitation.id, status: 'PENDING', expiresAt: { gt: new Date() } },
          data: { status: 'ACCEPTED', acceptedAt: new Date(), acceptedById: userId },
        });
        if (claimed.count !== 1) throw new ConflictException('Invitation was already used');
        const membership = await tx.organizationMembership.create({
          data: { organizationId: invitation.organizationId, userId, roleId: invitation.roleId },
        });
        await tx.auditLog.create({
          data: {
            organizationId: invitation.organizationId,
            actorId: userId,
            action: 'invitation.accepted',
            entityType: 'invitation',
            entityId: invitation.id,
          },
        });
        return { organizationId: invitation.organizationId, membershipId: membership.id };
      },
      { maxWait: 15_000, timeout: 15_000 },
    );
  }

  async auditLogs(tenant: TenantContext, page: PageDto) {
    const where = { organizationId: tenant.organizationId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        skip: page.offset,
        take: page.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          metadata: true,
          createdAt: true,
          actor: { select: { id: true, fullName: true, email: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, limit: page.limit, offset: page.offset };
  }
}
