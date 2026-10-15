import { Body, Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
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
import { ReverseMovementDto, StockCommandDto } from './inventory.dto';
import { InventoryService } from './inventory.service';

@ApiTags('inventory')
@ApiBearerAuth()
@UseGuards(TenantGuard, PermissionsGuard)
@Controller({ path: 'organizations/:organizationId', version: '1' })
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('stock-locations')
  @RequirePermissions('inventory.read')
  locations(@CurrentOrganization() tenant: TenantContext) {
    return this.inventory.locations(tenant.organizationId);
  }

  @Get('inventory')
  @RequirePermissions('inventory.read')
  list(@CurrentOrganization() tenant: TenantContext) {
    return this.inventory.list(tenant.organizationId);
  }

  @Get('inventory/reconciliation')
  @RequirePermissions('inventory.adjust')
  reconcile(@CurrentOrganization() tenant: TenantContext) {
    return this.inventory.reconcile(tenant.organizationId);
  }

  @Get('inventory/operations/:operationId')
  @RequirePermissions('inventory.read')
  operation(@CurrentOrganization() tenant: TenantContext, @Param('operationId') id: string) {
    return this.inventory.operation(tenant.organizationId, id);
  }

  @Get('inventory/:variantId/movements')
  @RequirePermissions('inventory.read')
  history(@CurrentOrganization() tenant: TenantContext, @Param('variantId') id: string) {
    return this.inventory.history(tenant.organizationId, id);
  }

  @Post('inventory/opening-stock')
  @RequirePermissions('inventory.adjust')
  opening(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Headers('idempotency-key') key: string,
    @Body() dto: StockCommandDto,
  ) {
    return this.inventory.mutate(tenant.organizationId, user.userId, key, 'OPENING', dto);
  }

  @Post('inventory/adjustments')
  @RequirePermissions('inventory.adjust')
  adjust(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Headers('idempotency-key') key: string,
    @Body() dto: StockCommandDto,
  ) {
    return this.inventory.mutate(tenant.organizationId, user.userId, key, 'ADJUSTMENT', dto);
  }

  @Post('inventory/movements/:movementId/reverse')
  @RequirePermissions('inventory.adjust')
  reverse(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Headers('idempotency-key') key: string,
    @Param('movementId') id: string,
    @Body() dto: ReverseMovementDto,
  ) {
    return this.inventory.reverse(tenant.organizationId, user.userId, key, id, dto.reason);
  }
}
