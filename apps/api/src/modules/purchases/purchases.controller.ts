import {
  Body,
  Controller,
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
  CreateGoodsReceiptDto,
  CreatePurchaseOrderDto,
  PurchaseDecisionDto,
  PurchasePageDto,
  ReorderRuleDto,
  SupplierProductDto,
  UpdatePurchaseOrderDto,
} from './purchases.dto';
import { PurchasesService } from './purchases.service';

@ApiTags('purchasing')
@ApiBearerAuth()
@UseGuards(TenantGuard, PermissionsGuard)
@Controller({ path: 'organizations/:organizationId', version: '1' })
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get('purchase-orders')
  @RequirePermissions('purchasing.read')
  list(@CurrentOrganization() tenant: TenantContext, @Query() page: PurchasePageDto) {
    return this.purchases.list(tenant, page);
  }

  @Post('purchase-orders')
  @RequirePermissions('purchasing.create')
  create(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreatePurchaseOrderDto,
  ) {
    return this.purchases.create(tenant, user.userId, dto);
  }

  @Get('purchase-orders/:purchaseOrderId')
  @RequirePermissions('purchasing.read')
  get(@CurrentOrganization() tenant: TenantContext, @Param('purchaseOrderId') id: string) {
    return this.purchases.get(tenant, id);
  }

  @Patch('purchase-orders/:purchaseOrderId')
  @RequirePermissions('purchasing.update')
  update(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('purchaseOrderId') id: string,
    @Body() dto: UpdatePurchaseOrderDto,
  ) {
    return this.purchases.updateDraft(tenant, user.userId, id, dto);
  }

  @Post('purchase-orders/:purchaseOrderId/submit')
  @RequirePermissions('purchasing.submit')
  submit(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('purchaseOrderId') id: string,
  ) {
    return this.purchases.transition(tenant, user.userId, id, 'submit');
  }

  @Post('purchase-orders/:purchaseOrderId/approve')
  @RequirePermissions('purchasing.approve')
  approve(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('purchaseOrderId') id: string,
    @Body() dto: PurchaseDecisionDto,
  ) {
    return this.purchases.transition(tenant, user.userId, id, 'approve', dto.comment);
  }

  @Post('purchase-orders/:purchaseOrderId/reject')
  @RequirePermissions('purchasing.approve')
  reject(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('purchaseOrderId') id: string,
    @Body() dto: PurchaseDecisionDto,
  ) {
    return this.purchases.transition(tenant, user.userId, id, 'reject', dto.comment);
  }

  @Post('purchase-orders/:purchaseOrderId/mark-ordered')
  @RequirePermissions('purchasing.approve')
  markOrdered(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('purchaseOrderId') id: string,
  ) {
    return this.purchases.transition(tenant, user.userId, id, 'mark-ordered');
  }

  @Post('purchase-orders/:purchaseOrderId/cancel')
  @RequirePermissions('purchasing.cancel')
  cancel(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('purchaseOrderId') id: string,
  ) {
    return this.purchases.transition(tenant, user.userId, id, 'cancel');
  }

  @Get('goods-receipts')
  @RequirePermissions('purchasing.read')
  receipts(@CurrentOrganization() tenant: TenantContext, @Query() page: PurchasePageDto) {
    return this.purchases.receipts(tenant, page);
  }

  @Post('goods-receipts')
  @RequirePermissions('purchasing.receive')
  receive(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Headers('idempotency-key') key: string,
    @Body() dto: CreateGoodsReceiptDto,
  ) {
    return this.purchases.receive(tenant, user.userId, key, dto);
  }

  @Get('goods-receipts/:receiptId')
  @RequirePermissions('purchasing.read')
  receipt(@CurrentOrganization() tenant: TenantContext, @Param('receiptId') id: string) {
    return this.purchases.receipt(tenant, id);
  }

  @Get('supplier-products')
  @RequirePermissions('purchasing.read')
  supplierProducts(@CurrentOrganization() tenant: TenantContext) {
    return this.purchases.supplierProducts(tenant);
  }

  @Post('supplier-products')
  @RequirePermissions('purchasing.supplier_products.manage')
  setSupplierProduct(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: SupplierProductDto,
  ) {
    return this.purchases.setSupplierProduct(tenant, user.userId, dto);
  }

  @Post('restocking/rules')
  @RequirePermissions('purchasing.restock')
  setReorderRule(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: ReorderRuleDto,
  ) {
    return this.purchases.setReorderRule(tenant, user.userId, dto);
  }

  @Get('restocking/recommendations')
  @RequirePermissions('purchasing.read')
  recommendations(@CurrentOrganization() tenant: TenantContext) {
    return this.purchases.recommendations(tenant);
  }

  @Post('restocking/recommendations/generate')
  @RequirePermissions('purchasing.restock')
  generateRecommendations(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
  ) {
    return this.purchases.generateRecommendations(tenant, user.userId);
  }
}
