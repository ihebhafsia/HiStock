import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class StockCommandDto {
  @IsUUID() variantId!: string;
  @IsOptional() @IsUUID() locationId?: string;
  @IsString() @Matches(/^(0|[1-9]\d{0,15})(\.\d{1,3})?$/) quantity!: string;
  @IsString() @MaxLength(200) reason!: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
  @IsOptional() @IsIn(['INCREASE', 'DECREASE']) direction?: 'INCREASE' | 'DECREASE';
}

export class ReverseMovementDto {
  @IsString() @MaxLength(200) reason!: string;
}
