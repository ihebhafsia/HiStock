import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PurchaseOrderStatus } from '../../generated/prisma';

const quantity = /^(?:[1-9]\d{0,15})(?:\.\d{1,3})?$/;
const money = /^(?:0|[1-9]\d{0,15})(?:\.\d{1,3})?$/;
const rate = /^(?:0(?:\.\d{1,6})?|1(?:\.0{1,6})?)$/;

export class PurchaseOrderLineDto {
  @IsUUID() variantId!: string;
  @IsString() @Matches(quantity) orderedQuantity!: string;
  @IsString() @Matches(money) unitCost!: string;
  @IsOptional() @IsString() @Matches(money) discountAmount?: string;
  @IsOptional() @IsString() @Matches(rate) taxRate?: string;
}

export class CreatePurchaseOrderDto {
  @IsUUID() supplierId!: string;
  @IsUUID() stockLocationId!: string;
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderLineDto)
  items!: PurchaseOrderLineDto[];
  @IsOptional() @IsDateString() expectedDeliveryDate?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class UpdatePurchaseOrderDto {
  @Type(() => Number) @IsInt() @Min(0) version!: number;
  @IsOptional() @IsDateString() expectedDeliveryDate?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class PurchaseDecisionDto {
  @IsOptional() @IsString() @MaxLength(1000) comment?: string;
}

export class PurchasePageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset = 0;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 25;
  @IsOptional() @IsEnum(PurchaseOrderStatus) status?: PurchaseOrderStatus;
  @IsOptional() @IsUUID() supplierId?: string;
}

export class GoodsReceiptLineDto {
  @IsUUID() purchaseOrderItemId!: string;
  @IsString() @Matches(quantity) receivedQuantity!: string;
  @IsString() @Matches(money) acceptedQuantity!: string;
  @IsString() @Matches(money) rejectedQuantity!: string;
  @IsOptional() @IsString() @MaxLength(300) rejectionReason?: string;
}

export class CreateGoodsReceiptDto {
  @IsUUID() purchaseOrderId!: string;
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GoodsReceiptLineDto)
  items!: GoodsReceiptLineDto[];
  @IsOptional() @IsString() @MaxLength(160) supplierDeliveryReference?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class ReorderRuleDto {
  @IsUUID() variantId!: string;
  @IsUUID() stockLocationId!: string;
  @IsString() @Matches(money) minimumQuantity!: string;
  @IsString() @Matches(money) targetQuantity!: string;
}

export class SupplierProductDto {
  @IsUUID() supplierId!: string;
  @IsUUID() variantId!: string;
  @IsOptional() @IsString() @MaxLength(100) supplierSku?: string;
  @IsOptional() @IsString() @Matches(money) lastPurchaseCost?: string;
  @IsString() @Matches(/^[A-Z]{3}$/) currency!: string;
  @IsString() @Matches(quantity) minimumOrderQuantity!: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(3650) leadTimeDays!: number;
  @IsOptional() @IsBoolean() isPreferred?: boolean;
}
