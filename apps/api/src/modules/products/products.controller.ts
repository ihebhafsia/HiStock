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
import {
  CatalogPageDto,
  CreateAttributeDto,
  CreateCategoryDto,
  CreateProductDto,
  CreateVariantDto,
  UpdateCategoryDto,
  UpdateProductDto,
  UpdateVariantDto,
} from './catalog.dto';
import { ProductsService } from './products.service';

@ApiTags('catalog')
@ApiBearerAuth()
@UseGuards(TenantGuard, PermissionsGuard)
@Controller({ path: 'organizations/:organizationId', version: '1' })
export class ProductsController {
  constructor(private readonly products: ProductsService) {}
  private cost(tenant: TenantContext) {
    return tenant.permissions.includes('products.view_cost');
  }

  @Get('products')
  @RequirePermissions('products.read')
  list(@CurrentOrganization() tenant: TenantContext, @Query() page: CatalogPageDto) {
    return this.products.list(tenant, page, this.cost(tenant));
  }

  @Get('products/search')
  @RequirePermissions('products.read')
  search(@CurrentOrganization() tenant: TenantContext, @Query() page: CatalogPageDto) {
    return this.products.list(tenant, page, this.cost(tenant));
  }

  @Get('products/barcode/:barcode')
  @RequirePermissions('products.read')
  barcode(@CurrentOrganization() tenant: TenantContext, @Param('barcode') barcode: string) {
    return this.products.barcode(tenant, barcode, this.cost(tenant));
  }

  @Post('products')
  @RequirePermissions('products.create')
  create(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateProductDto,
  ) {
    return this.products.create(tenant, user.userId, dto);
  }

  @Get('products/:productId')
  @RequirePermissions('products.read')
  get(@CurrentOrganization() tenant: TenantContext, @Param('productId') id: string) {
    return this.products.get(tenant, id, this.cost(tenant));
  }

  @Patch('products/:productId')
  @RequirePermissions('products.update')
  update(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('productId') id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(tenant, user.userId, id, dto);
  }

  @Delete('products/:productId')
  @RequirePermissions('products.delete')
  archive(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('productId') id: string,
  ) {
    return this.products.archive(tenant, user.userId, id);
  }

  @Post('products/:productId/restore')
  @RequirePermissions('products.update')
  restore(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('productId') id: string,
  ) {
    return this.products.restore(tenant, user.userId, id);
  }

  @Get('categories')
  @RequirePermissions('categories.read')
  categories(@CurrentOrganization() tenant: TenantContext) {
    return this.products.categories(tenant);
  }

  @Post('categories')
  @RequirePermissions('categories.manage')
  createCategory(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.products.createCategory(tenant, user.userId, dto);
  }

  @Patch('categories/:categoryId')
  @RequirePermissions('categories.manage')
  updateCategory(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('categoryId') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.products.updateCategory(tenant, user.userId, id, dto);
  }

  @Delete('categories/:categoryId')
  @RequirePermissions('categories.manage')
  archiveCategory(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('categoryId') id: string,
  ) {
    return this.products.archiveCategory(tenant, user.userId, id);
  }

  @Get('products/:productId/variants')
  @RequirePermissions('products.read')
  variants(@CurrentOrganization() tenant: TenantContext, @Param('productId') productId: string) {
    return this.products.variants(tenant, productId, this.cost(tenant));
  }

  @Post('products/:productId/variants')
  @RequirePermissions('variants.manage')
  createVariant(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('productId') productId: string,
    @Body() dto: CreateVariantDto,
  ) {
    return this.products.createVariant(tenant, user.userId, productId, dto);
  }

  @Patch('products/:productId/variants/:variantId')
  @RequirePermissions('variants.manage')
  updateVariant(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('productId') productId: string,
    @Param('variantId') variantId: string,
    @Body() dto: UpdateVariantDto,
  ) {
    return this.products.updateVariant(tenant, user.userId, productId, variantId, dto);
  }

  @Delete('products/:productId/variants/:variantId')
  @RequirePermissions('variants.manage')
  deactivateVariant(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Param('productId') productId: string,
    @Param('variantId') variantId: string,
  ) {
    return this.products.deactivateVariant(tenant, user.userId, productId, variantId);
  }

  @Get('units')
  @RequirePermissions('products.read')
  units(@CurrentOrganization() tenant: TenantContext) {
    return this.products.units(tenant);
  }

  @Get('attributes')
  @RequirePermissions('products.read')
  attributes(@CurrentOrganization() tenant: TenantContext) {
    return this.products.attributes(tenant);
  }

  @Post('attributes')
  @RequirePermissions('variants.manage')
  createAttribute(
    @CurrentOrganization() tenant: TenantContext,
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateAttributeDto,
  ) {
    return this.products.createAttribute(tenant, user.userId, dto);
  }
}
