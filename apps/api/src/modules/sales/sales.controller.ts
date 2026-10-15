import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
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
import {
  AddCartItemDto,
  CheckoutDto,
  CreateCartDto,
  SalesPageDto,
  UpdateCartItemDto,
} from './sales.dto';
import { SalesService } from './sales.service';

@ApiTags('sales')
@ApiBearerAuth()
@UseGuards(TenantGuard, PermissionsGuard)
@Controller({ path: 'organizations/:organizationId', version: '1' })
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Post('pos/carts')
  @RequirePermissions('sales.create')
  createCart(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateCartDto,
  ) {
    return this.sales.createCart(tenant, user.userId, dto);
  }

  @Get('pos/carts/:cartId')
  @RequirePermissions('sales.create')
  getCart(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('cartId') id: string,
  ) {
    return this.sales.getCart(tenant, user.userId, id);
  }

  @Post('pos/carts/:cartId/items')
  @RequirePermissions('sales.create')
  addItem(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('cartId') id: string,
    @Body() dto: AddCartItemDto,
  ) {
    return this.sales.addItem(tenant, user.userId, id, dto);
  }

  @Patch('pos/carts/:cartId/items/:itemId')
  @RequirePermissions('sales.create')
  updateItem(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('cartId') cartId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.sales.updateItem(tenant, user.userId, cartId, itemId, dto);
  }

  @Delete('pos/carts/:cartId/items/:itemId')
  @RequirePermissions('sales.create')
  removeItem(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('cartId') cartId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.sales.removeItem(tenant, user.userId, cartId, itemId);
  }

  @Post('pos/carts/:cartId/quote')
  @RequirePermissions('sales.create')
  quote(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('cartId') id: string,
  ) {
    return this.sales.quote(tenant, user.userId, id);
  }

  @Post('pos/carts/:cartId/checkout')
  @RequirePermissions('sales.checkout')
  checkout(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('cartId') id: string,
    @Headers('idempotency-key') key: string,
    @Body() dto: CheckoutDto,
  ) {
    return this.sales.checkout(tenant, user.userId, id, key, dto);
  }

  @Get('sales')
  @RequirePermissions('sales.read')
  list(@CurrentOrganization() tenant: TenantContext, @Query() page: SalesPageDto) {
    return this.sales.list(tenant, page);
  }

  @Get('sales/:saleId')
  @RequirePermissions('sales.read')
  get(@CurrentOrganization() tenant: TenantContext, @Param('saleId') id: string) {
    return this.sales.get(tenant, id);
  }
}
