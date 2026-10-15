import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthPrincipal } from '../auth/auth.types';
import { OrganizationsService } from './organizations.service';
import {
  AcceptInvitationDto,
  CreateOrganizationDto,
  InviteMemberDto,
  PageDto,
  TransferOwnershipDto,
  UpdateMemberDto,
  UpdateOrganizationDto,
} from './organization.dto';
import {
  CurrentOrganization,
  PermissionsGuard,
  RequirePermissions,
  TenantGuard,
  type TenantContext,
} from './tenant-context';

@ApiTags('organizations')
@ApiBearerAuth()
@Controller({ path: 'organizations', version: '1' })
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  create(@CurrentUser() user: AuthPrincipal, @Body() dto: CreateOrganizationDto) {
    return this.organizations.create(user.userId, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthPrincipal) {
    return this.organizations.list(user.userId);
  }

  @Get(':organizationId')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('organization.read')
  get(@CurrentOrganization() tenant: TenantContext) {
    return this.organizations.get(tenant);
  }

  @Patch(':organizationId')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('organization.update')
  update(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.organizations.update(tenant, user.userId, dto);
  }

  @Get(':organizationId/members')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.read')
  members(@CurrentOrganization() tenant: TenantContext, @Query() page: PageDto) {
    return this.organizations.members(tenant, page);
  }

  @Patch(':organizationId/members/:memberId')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.update')
  updateMember(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.organizations.updateMember(tenant, user.userId, memberId, dto);
  }

  @Delete(':organizationId/members/:memberId')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.remove')
  removeMember(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('memberId') memberId: string,
  ) {
    return this.organizations.removeMember(tenant, user.userId, memberId);
  }

  @Post(':organizationId/transfer-ownership')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.update')
  transferOwnership(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: TransferOwnershipDto,
  ) {
    return this.organizations.transferOwnership(tenant, user.userId, dto);
  }

  @Get(':organizationId/roles')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('roles.read')
  roles(@CurrentOrganization() tenant: TenantContext) {
    return this.organizations.roles(tenant);
  }

  @Get(':organizationId/permissions')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('roles.read')
  permissions() {
    return this.organizations.permissions();
  }

  @Post(':organizationId/invitations')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.invite')
  invite(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: InviteMemberDto,
  ) {
    return this.organizations.invite(tenant, user.userId, dto);
  }

  @Get(':organizationId/invitations')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.read')
  invitations(@CurrentOrganization() tenant: TenantContext, @Query() page: PageDto) {
    return this.organizations.invitations(tenant, page);
  }

  @Delete(':organizationId/invitations/:invitationId')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.invite')
  revoke(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('invitationId') invitationId: string,
  ) {
    return this.organizations.revokeInvitation(tenant, user.userId, invitationId);
  }

  @Post(':organizationId/invitations/:invitationId/resend')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('members.invite')
  resend(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('invitationId') invitationId: string,
  ) {
    return this.organizations.resendInvitation(tenant, user.userId, invitationId);
  }

  @Get(':organizationId/audit-logs')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions('audit.read')
  auditLogs(@CurrentOrganization() tenant: TenantContext, @Query() page: PageDto) {
    return this.organizations.auditLogs(tenant, page);
  }
}

@ApiTags('invitations')
@ApiBearerAuth()
@Controller({ path: 'invitations', version: '1' })
export class InvitationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post('accept')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  accept(@CurrentUser() user: AuthPrincipal, @Body() dto: AcceptInvitationDto) {
    return this.organizations.acceptInvitation(user.userId, dto);
  }
}
