import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ArrayNotEmpty,
  ArrayUnique,
} from 'class-validator';
import {
  BusinessContactRole,
  BusinessContactStatus,
  BusinessContactType,
} from '../../generated/prisma';

export class ContactPageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset = 0;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 25;
  @IsOptional() @IsString() @MaxLength(160) q?: string;
  @IsOptional() @IsEnum(BusinessContactRole) role?: BusinessContactRole;
  @IsOptional() @IsEnum(BusinessContactStatus) status?: BusinessContactStatus;
  @IsOptional() @IsEnum(BusinessContactType) type?: BusinessContactType;
  @IsOptional() @IsString() @Matches(/^(nameAsc|nameDesc|newest|oldest|updated)$/) sort?: string;
}

export class CreateContactDto {
  @IsEnum(BusinessContactType) type!: BusinessContactType;
  @IsString() @MinLength(1) @MaxLength(200) displayName!: string;
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(BusinessContactRole, { each: true })
  roles!: BusinessContactRole[];
  @IsOptional() @IsString() @MaxLength(200) legalName?: string;
  @IsOptional() @IsString() @MaxLength(100) firstName?: string;
  @IsOptional() @IsString() @MaxLength(100) lastName?: string;
  @IsOptional() @IsEmail() @MaxLength(254) email?: string;
  @IsOptional() @IsString() @Matches(/^\+?[0-9 ().-]{5,40}$/) phone?: string;
  @IsOptional() @IsString() @Matches(/^\+?[0-9 ().-]{5,40}$/) alternatePhone?: string;
  @IsOptional() @IsString() @Matches(/^https?:\/\/\S+$/) @MaxLength(500) website?: string;
  @IsOptional() @IsString() @MaxLength(100) taxIdentifier?: string;
  @IsOptional() @IsString() @MaxLength(100) registrationNumber?: string;
  @IsOptional() @IsString() @MaxLength(12) preferredLanguage?: string;
  @IsOptional() @IsString() @Matches(/^[A-Z]{3}$/) currency?: string;
  @IsOptional() @IsString() @MaxLength(4000) notes?: string;
}

export class UpdateContactDto extends CreateContactDto {
  @IsOptional() declare type: BusinessContactType;
  @IsOptional() declare displayName: string;
  @IsOptional() declare roles: BusinessContactRole[];
  @IsOptional() @IsEnum(BusinessContactStatus) status?: BusinessContactStatus;
}

export class ContactIdDto {
  @IsUUID() contactId!: string;
}
