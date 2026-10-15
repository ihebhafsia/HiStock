import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ProductStatus, ProductType } from '../../generated/prisma';

export class CatalogPageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset = 0;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 25;
  @IsOptional() @IsString() @MaxLength(160) q?: string;
  @IsOptional() @IsEnum(ProductStatus) status?: ProductStatus;
  @IsOptional() @IsEnum(ProductType) productType?: ProductType;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(120) brand?: string;
  @IsOptional() @IsString() @Matches(/^(nameAsc|nameDesc|newest|oldest|updated)$/) sort?: string;
}

export class CreateCategoryDto {
  @IsString() @MinLength(1) @MaxLength(160) name!: string;
  @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(160) slug!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsOptional() @Type(() => Number) @IsInt() sortOrder?: number;
}

export class UpdateCategoryDto extends CreateCategoryDto {
  @IsOptional() declare name: string;
  @IsOptional() declare slug: string;
}

export class CreateVariantDto {
  @IsString() @MinLength(1) @MaxLength(100) sku!: string;
  @IsOptional() @IsString() @MaxLength(160) barcode?: string;
  @IsString() @MinLength(1) @MaxLength(160) name!: string;
  @IsOptional() @IsObject() attributes?: Record<string, string>;
  @IsString() @Matches(/^\d{1,16}(?:\.\d{1,3})?$/) salePrice!: string;
  @IsString() @Matches(/^\d{1,16}(?:\.\d{1,3})?$/) referenceCost!: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateVariantDto extends CreateVariantDto {
  @IsOptional() declare sku: string;
  @IsOptional() declare name: string;
  @IsOptional() declare salePrice: string;
  @IsOptional() declare referenceCost: string;
}

export class CreateProductDto {
  @IsString() @MinLength(1) @MaxLength(200) name!: string;
  @IsOptional() @IsString() @MaxLength(4000) description?: string;
  @IsOptional() @IsString() @MaxLength(120) brand?: string;
  @IsEnum(ProductType) productType!: ProductType;
  @IsOptional() @IsEnum(ProductStatus) status?: ProductStatus;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsUUID() baseUnitId!: string;
  @IsBoolean() trackInventory!: boolean;
  @IsOptional() @IsBoolean() isTaxable?: boolean;
  @IsOptional() @ValidateNested() @Type(() => CreateVariantDto) variant?: CreateVariantDto;
}

export class UpdateProductDto extends CreateProductDto {
  @IsOptional() declare name: string;
  @IsOptional() declare productType: ProductType;
  @IsOptional() declare baseUnitId: string;
  @IsOptional() declare trackInventory: boolean;
  @IsOptional() declare variant: CreateVariantDto;
}

export class CreateAttributeDto {
  @IsString() @MinLength(1) @MaxLength(100) name!: string;
  @IsOptional() @IsString() @MaxLength(30) type?: string;
}
