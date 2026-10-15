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
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthPrincipal } from '../auth/auth.types';
import {
  CurrentOrganization,
  PermissionsGuard,
  RequirePermissions,
  TenantGuard,
  type TenantContext,
} from '../organizations/tenant-context';
import { ContactPageDto, CreateContactDto, UpdateContactDto } from './contacts.dto';
import { ContactsService } from './contacts.service';

@ApiTags('contacts')
@ApiBearerAuth()
@UseGuards(TenantGuard, PermissionsGuard)
@Controller({ path: 'organizations/:organizationId/contacts', version: '1' })
export class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  @RequirePermissions('contacts.read')
  list(@CurrentOrganization() tenant: TenantContext, @Query() page: ContactPageDto) {
    return this.contacts.list(tenant, page);
  }

  @Get('duplicates')
  @RequirePermissions('contacts.read')
  duplicates(
    @CurrentOrganization() tenant: TenantContext,
    @Query('email') email?: string,
    @Query('phone') phone?: string,
    @Query('taxIdentifier') taxIdentifier?: string,
  ) {
    return this.contacts.duplicates(tenant, email, phone, taxIdentifier);
  }

  @Post()
  @RequirePermissions('contacts.create')
  create(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateContactDto,
  ) {
    return this.contacts.create(tenant, user.userId, dto);
  }

  @Get(':contactId')
  @RequirePermissions('contacts.read')
  get(@CurrentOrganization() tenant: TenantContext, @Param('contactId') id: string) {
    return this.contacts.get(tenant, id);
  }

  @Patch(':contactId')
  @RequirePermissions('contacts.update')
  update(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('contactId') id: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.contacts.update(tenant, user.userId, id, dto);
  }

  @Delete(':contactId')
  @RequirePermissions('contacts.archive')
  archive(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('contactId') id: string,
  ) {
    return this.contacts.setArchived(tenant, user.userId, id, true);
  }

  @Post(':contactId/restore')
  @RequirePermissions('contacts.archive')
  restore(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('contactId') id: string,
  ) {
    return this.contacts.setArchived(tenant, user.userId, id, false);
  }
}
