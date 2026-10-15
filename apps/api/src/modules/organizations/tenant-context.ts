import {
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  CanActivate,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SetMetadata } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { PermissionKey } from './permissions';

export interface TenantContext {
  organizationId: string;
  membershipId: string;
  roleId: string;
  roleName: string;
  permissions: readonly string[];
}

export interface TenantRequest extends AuthenticatedRequest {
  tenant?: TenantContext;
}

export const CurrentOrganization = createParamDecorator(
  (_: unknown, context: ExecutionContext): TenantContext => {
    const tenant = context.switchToHttp().getRequest<TenantRequest>().tenant;
    if (!tenant) throw new ForbiddenException('Organization context is required');
    return tenant;
  },
);

const PERMISSIONS_METADATA = 'histock:permissions';
export const RequirePermissions = (...permissions: PermissionKey[]) =>
  SetMetadata(PERMISSIONS_METADATA, permissions);

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const organizationId = request.params.organizationId;
    if (
      typeof organizationId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        organizationId,
      )
    ) {
      throw new ForbiddenException('Valid organization context is required');
    }
    const membership = await this.prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId: request.user.userId } },
      include: {
        organization: { select: { status: true, deletedAt: true } },
        role: { include: { permissions: { include: { permission: true } } } },
      },
    });
    if (
      !membership ||
      membership.status !== 'ACTIVE' ||
      membership.organization.status !== 'ACTIVE' ||
      membership.organization.deletedAt
    ) {
      throw new ForbiddenException('No active organization membership');
    }
    request.tenant = {
      organizationId,
      membershipId: membership.id,
      roleId: membership.roleId,
      roleName: membership.role.name,
      permissions: membership.role.permissions.map((entry) => entry.permission.key),
    };
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required =
      this.reflector.getAllAndOverride<PermissionKey[]>(PERMISSIONS_METADATA, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const tenant = context.switchToHttp().getRequest<TenantRequest>().tenant;
    if (!tenant || !required.every((key) => tenant.permissions.includes(key))) {
      throw new ForbiddenException('Insufficient organization permissions');
    }
    return true;
  }
}
