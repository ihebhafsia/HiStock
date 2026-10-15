import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { SalePaymentMethod, SaleStatus } from '../../generated/prisma';

export class CreateCartDto {
  @IsUUID() stockLocationId!: string;
  @IsOptional() @IsUUID() customerId?: string;
}

export class AddCartItemDto {
  @IsUUID() variantId!: string;
  @IsString() @Matches(/^\d{1,16}(?:\.\d{1,3})?$/) quantity!: string;
}

export class UpdateCartItemDto {
  @IsString() @Matches(/^\d{1,16}(?:\.\d{1,3})?$/) quantity!: string;
}

export class CheckoutDto {
  @IsEnum(SalePaymentMethod) method!: SalePaymentMethod;
  @IsString() @Matches(/^\d{1,16}(?:\.\d{1,3})?$/) amount!: string;
  @IsOptional() @IsString() @MaxLength(160) reference?: string;
}

export class SalesPageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset = 0;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 25;
  @IsOptional() @IsEnum(SaleStatus) status?: SaleStatus;
  @IsOptional() @IsUUID() customerId?: string;
}
