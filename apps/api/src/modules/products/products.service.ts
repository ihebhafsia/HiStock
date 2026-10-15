import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProductStatus, ProductType } from '../../generated/prisma';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { TenantContext } from '../organizations/tenant-context';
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

const money = (value: string) => new Prisma.Decimal(value);
const dbConflict = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
    throw new ConflictException(
      'SKU, barcode, slug, or attribute already exists in this organization',
    );
  throw error;
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private audit(
    tx: Prisma.TransactionClient,
    organizationId: string,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    return tx.auditLog.create({
      data: { organizationId, actorId, action, entityType, entityId, metadata },
    });
  }

  private async category(organizationId: string, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { id, organizationId, deletedAt: null, isActive: true },
    });
    if (!category) throw new BadRequestException('Active category not found in organization');
    return category;
  }

  private async unit(organizationId: string, id: string) {
    const unit = await this.prisma.unitOfMeasure.findFirst({
      where: { id, isActive: true, OR: [{ organizationId }, { organizationId: null }] },
    });
    if (!unit) throw new BadRequestException('Unit not available in organization');
    return unit;
  }

  private async product(organizationId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, organizationId },
      include: {
        category: true,
        baseUnit: true,
        variants: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] },
      },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async list(tenant: TenantContext, page: CatalogPageDto, canViewCost: boolean) {
    const organizationId = tenant.organizationId;
    const where: Prisma.ProductWhereInput = {
      organizationId,
      ...(page.status ? { status: page.status } : { status: { not: ProductStatus.ARCHIVED } }),
      ...(page.productType ? { productType: page.productType } : {}),
      ...(page.categoryId ? { categoryId: page.categoryId } : {}),
      ...(page.brand ? { brand: { contains: page.brand, mode: 'insensitive' } } : {}),
      ...(page.q
        ? {
            OR: [
              { name: { contains: page.q, mode: 'insensitive' } },
              { brand: { contains: page.q, mode: 'insensitive' } },
              {
                variants: {
                  some: {
                    OR: [
                      { sku: { contains: page.q, mode: 'insensitive' } },
                      { barcode: { contains: page.q, mode: 'insensitive' } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };
    const sort = page.sort ?? 'newest';
    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      sort === 'nameAsc'
        ? [{ name: 'asc' }, { id: 'asc' }]
        : sort === 'nameDesc'
          ? [{ name: 'desc' }, { id: 'asc' }]
          : sort === 'oldest'
            ? [{ createdAt: 'asc' }, { id: 'asc' }]
            : sort === 'updated'
              ? [{ updatedAt: 'desc' }, { id: 'asc' }]
              : [{ createdAt: 'desc' }, { id: 'asc' }];
    const [total, items] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy,
        skip: page.offset,
        take: page.limit,
        include: {
          category: { select: { id: true, name: true } },
          variants: { where: { isDefault: true }, take: 1 },
        },
      }),
    ]);
    return { total, items: items.map((item) => this.redact(item, canViewCost)) };
  }

  private redact<T extends { variants: { referenceCost: Prisma.Decimal }[] }>(
    item: T,
    canViewCost: boolean,
  ) {
    if (canViewCost) return item;
    return {
      ...item,
      variants: item.variants.map(({ referenceCost: cost, ...variant }) => {
        void cost;
        return variant;
      }),
    };
  }

  async get(tenant: TenantContext, id: string, canViewCost: boolean) {
    return this.redact(await this.product(tenant.organizationId, id), canViewCost);
  }

  async create(tenant: TenantContext, actorId: string, dto: CreateProductDto) {
    const organizationId = tenant.organizationId;
    if (dto.status === ProductStatus.ARCHIVED)
      throw new BadRequestException('Use archive to archive products');
    if (dto.productType === ProductType.SERVICE && dto.trackInventory)
      throw new BadRequestException('Services cannot track inventory');
    if (dto.productType === ProductType.SIMPLE && !dto.variant)
      throw new BadRequestException('Simple products require a default variant');
    if (dto.status === ProductStatus.ACTIVE && !dto.variant)
      throw new BadRequestException('Active products need a variant');
    if (dto.categoryId) await this.category(organizationId, dto.categoryId);
    await this.unit(organizationId, dto.baseUnitId);
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { currency: true },
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            organizationId,
            createdById: actorId,
            name: dto.name.trim(),
            description: dto.description,
            brand: dto.brand,
            productType: dto.productType,
            status: dto.status,
            categoryId: dto.categoryId,
            baseUnitId: dto.baseUnitId,
            trackInventory: dto.trackInventory,
            isTaxable: dto.isTaxable,
          },
        });
        if (dto.variant)
          await tx.productVariant.create({
            data: {
              organizationId,
              productId: product.id,
              sku: dto.variant.sku.trim(),
              barcode: dto.variant.barcode?.trim() || null,
              name: dto.variant.name.trim(),
              attributes: dto.variant.attributes ?? {},
              salePrice: money(dto.variant.salePrice),
              referenceCost: money(dto.variant.referenceCost),
              currency: organization.currency,
              isDefault: true,
            },
          });
        await this.audit(tx, organizationId, actorId, 'product.created', 'Product', product.id);
        return tx.product.findUniqueOrThrow({
          where: { id: product.id },
          include: { variants: true },
        });
      });
    } catch (error) {
      return dbConflict(error);
    }
  }

  async update(tenant: TenantContext, actorId: string, id: string, dto: UpdateProductDto) {
    const current = await this.product(tenant.organizationId, id);
    if (current.status === ProductStatus.ARCHIVED)
      throw new BadRequestException('Restore archived products before editing');
    if (dto.status === ProductStatus.ARCHIVED)
      throw new BadRequestException('Use archive to archive products');
    if (dto.variant) throw new BadRequestException('Edit variants using the variants endpoint');
    if (
      dto.status === ProductStatus.ACTIVE &&
      !current.variants.some((item) => item.isActive && item.isDefault)
    )
      throw new BadRequestException('Active products need an active default variant');
    if (dto.productType === ProductType.SERVICE && (dto.trackInventory ?? current.trackInventory))
      throw new BadRequestException('Services cannot track inventory');
    if (dto.categoryId) await this.category(tenant.organizationId, dto.categoryId);
    if (dto.baseUnitId) await this.unit(tenant.organizationId, dto.baseUnitId);
    if (dto.productType && dto.productType !== current.productType && current.variants.length > 1)
      throw new BadRequestException('Remove extra variants before changing product type');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const product = await tx.product.update({
          where: { id },
          data: {
            name: dto.name?.trim(),
            description: dto.description,
            brand: dto.brand,
            productType: dto.productType,
            status: dto.status,
            categoryId: dto.categoryId,
            baseUnitId: dto.baseUnitId,
            trackInventory: dto.trackInventory,
            isTaxable: dto.isTaxable,
          },
        });
        await this.audit(tx, tenant.organizationId, actorId, 'product.updated', 'Product', id, {
          fields: Object.keys(dto),
        });
        return product;
      });
    } catch (error) {
      return dbConflict(error);
    }
  }

  async archive(tenant: TenantContext, actorId: string, id: string) {
    await this.product(tenant.organizationId, id);
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: { status: ProductStatus.ARCHIVED, deletedAt: new Date() },
      });
      await this.audit(tx, tenant.organizationId, actorId, 'product.archived', 'Product', id);
      return product;
    });
  }

  async restore(tenant: TenantContext, actorId: string, id: string) {
    const current = await this.product(tenant.organizationId, id);
    if (current.status !== ProductStatus.ARCHIVED)
      throw new BadRequestException('Product is not archived');
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: { status: ProductStatus.DRAFT, deletedAt: null },
      });
      await this.audit(tx, tenant.organizationId, actorId, 'product.restored', 'Product', id);
      return product;
    });
  }

  async categories(tenant: TenantContext) {
    return {
      items: await this.prisma.category.findMany({
        where: { organizationId: tenant.organizationId, deletedAt: null },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
    };
  }

  async createCategory(tenant: TenantContext, actorId: string, dto: CreateCategoryDto) {
    if (dto.parentId) await this.category(tenant.organizationId, dto.parentId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await tx.category.create({
          data: { ...dto, organizationId: tenant.organizationId, name: dto.name.trim() },
        });
        await this.audit(
          tx,
          tenant.organizationId,
          actorId,
          'category.created',
          'Category',
          category.id,
        );
        return category;
      });
    } catch (error) {
      return dbConflict(error);
    }
  }

  async updateCategory(tenant: TenantContext, actorId: string, id: string, dto: UpdateCategoryDto) {
    await this.category(tenant.organizationId, id);
    if (dto.parentId) {
      let cursor: string | null = dto.parentId;
      while (cursor) {
        if (cursor === id)
          throw new BadRequestException('Category hierarchy cannot contain a cycle');
        const parent: { parentId: string | null } = await this.category(
          tenant.organizationId,
          cursor,
        );
        cursor = parent.parentId;
      }
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await tx.category.update({
          where: { id },
          data: { ...dto, name: dto.name?.trim() },
        });
        await this.audit(tx, tenant.organizationId, actorId, 'category.updated', 'Category', id, {
          fields: Object.keys(dto),
        });
        return category;
      });
    } catch (error) {
      return dbConflict(error);
    }
  }

  async archiveCategory(tenant: TenantContext, actorId: string, id: string) {
    await this.category(tenant.organizationId, id);
    const [children, products] = await Promise.all([
      this.prisma.category.count({
        where: { organizationId: tenant.organizationId, parentId: id, deletedAt: null },
      }),
      this.prisma.product.count({
        where: {
          organizationId: tenant.organizationId,
          categoryId: id,
          status: { not: ProductStatus.ARCHIVED },
        },
      }),
    ]);
    if (children || products)
      throw new ConflictException('Category has active children or products');
    return this.prisma.$transaction(async (tx) => {
      const category = await tx.category.update({
        where: { id },
        data: { isActive: false, deletedAt: new Date() },
      });
      await this.audit(tx, tenant.organizationId, actorId, 'category.archived', 'Category', id);
      return category;
    });
  }

  async variants(tenant: TenantContext, productId: string, canViewCost: boolean) {
    await this.product(tenant.organizationId, productId);
    const items = await this.prisma.productVariant.findMany({
      where: { organizationId: tenant.organizationId, productId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return {
      items: canViewCost
        ? items
        : items.map(({ referenceCost: cost, ...variant }) => {
            void cost;
            return variant;
          }),
    };
  }

  async createVariant(
    tenant: TenantContext,
    actorId: string,
    productId: string,
    dto: CreateVariantDto,
  ) {
    const product = await this.product(tenant.organizationId, productId);
    if (product.status === ProductStatus.ARCHIVED)
      throw new BadRequestException('Archived products cannot be modified');
    if (product.productType !== ProductType.VARIABLE)
      throw new BadRequestException('Additional variants require a variable product');
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: tenant.organizationId },
      select: { currency: true },
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.isDefault)
          await tx.productVariant.updateMany({
            where: { organizationId: tenant.organizationId, productId },
            data: { isDefault: false },
          });
        const variant = await tx.productVariant.create({
          data: {
            organizationId: tenant.organizationId,
            productId,
            sku: dto.sku.trim(),
            barcode: dto.barcode?.trim() || null,
            name: dto.name.trim(),
            attributes: dto.attributes ?? {},
            salePrice: money(dto.salePrice),
            referenceCost: money(dto.referenceCost),
            currency: organization.currency,
            isDefault: dto.isDefault ?? product.variants.length === 0,
            isActive: dto.isActive ?? true,
          },
        });
        await this.audit(
          tx,
          tenant.organizationId,
          actorId,
          'variant.created',
          'ProductVariant',
          variant.id,
          { productId },
        );
        return variant;
      });
    } catch (error) {
      return dbConflict(error);
    }
  }

  async updateVariant(
    tenant: TenantContext,
    actorId: string,
    productId: string,
    variantId: string,
    dto: UpdateVariantDto,
  ) {
    const product = await this.product(tenant.organizationId, productId);
    if (product.status === ProductStatus.ARCHIVED)
      throw new BadRequestException('Archived products cannot be modified');
    const existing = product.variants.find((variant) => variant.id === variantId);
    if (!existing) throw new NotFoundException('Variant not found');
    if (existing.isDefault && dto.isDefault === false)
      throw new BadRequestException('A product must keep its default variant');
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.isDefault)
          await tx.productVariant.updateMany({
            where: { organizationId: tenant.organizationId, productId },
            data: { isDefault: false },
          });
        const variant = await tx.productVariant.update({
          where: { id: variantId },
          data: {
            sku: dto.sku?.trim(),
            barcode: dto.barcode?.trim(),
            name: dto.name?.trim(),
            attributes: dto.attributes,
            salePrice: dto.salePrice ? money(dto.salePrice) : undefined,
            referenceCost: dto.referenceCost ? money(dto.referenceCost) : undefined,
            isDefault: dto.isDefault,
            isActive: dto.isActive,
          },
        });
        await this.audit(
          tx,
          tenant.organizationId,
          actorId,
          'variant.updated',
          'ProductVariant',
          variantId,
          { fields: Object.keys(dto) },
        );
        return variant;
      });
    } catch (error) {
      return dbConflict(error);
    }
  }

  async deactivateVariant(
    tenant: TenantContext,
    actorId: string,
    productId: string,
    variantId: string,
  ) {
    const product = await this.product(tenant.organizationId, productId);
    const variant = product.variants.find((item) => item.id === variantId);
    if (!variant) throw new NotFoundException('Variant not found');
    if (variant.isDefault) throw new ConflictException('Default variant cannot be deactivated');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.productVariant.update({
        where: { id: variantId },
        data: { isActive: false },
      });
      await this.audit(
        tx,
        tenant.organizationId,
        actorId,
        'variant.deactivated',
        'ProductVariant',
        variantId,
      );
      return updated;
    });
  }

  async barcode(tenant: TenantContext, barcode: string, canViewCost: boolean) {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        organizationId: tenant.organizationId,
        barcode,
        isActive: true,
        product: { status: ProductStatus.ACTIVE },
      },
      include: { product: true },
    });
    if (!variant) throw new NotFoundException('Barcode not found');
    return canViewCost ? variant : { ...variant, referenceCost: undefined };
  }

  units(tenant: TenantContext) {
    return this.prisma.unitOfMeasure
      .findMany({
        where: {
          isActive: true,
          OR: [{ organizationId: tenant.organizationId }, { organizationId: null }],
        },
        orderBy: { name: 'asc' },
      })
      .then((items) => ({ items }));
  }

  attributes(tenant: TenantContext) {
    return this.prisma.productAttribute
      .findMany({
        where: { organizationId: tenant.organizationId },
        include: { values: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { name: 'asc' },
      })
      .then((items) => ({ items }));
  }

  async createAttribute(tenant: TenantContext, actorId: string, dto: CreateAttributeDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const attribute = await tx.productAttribute.create({
          data: {
            organizationId: tenant.organizationId,
            name: dto.name.trim(),
            type: dto.type ?? 'TEXT',
          },
        });
        await this.audit(
          tx,
          tenant.organizationId,
          actorId,
          'attribute.created',
          'ProductAttribute',
          attribute.id,
        );
        return attribute;
      });
    } catch (error) {
      return dbConflict(error);
    }
  }
}
