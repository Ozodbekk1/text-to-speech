import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MAX_TOPUP_USD = 10_000;
export const MAX_TOPUP_CENTS = MAX_TOPUP_USD * 100;

export class TopUpDto {
  @ApiPropertyOptional({
    example: 25,
    minimum: 0.01,
    maximum: MAX_TOPUP_USD,
    description:
      'Amount in USD (e.g. 25 = $25.00, max $10,000.00). Provide either amountUsd or amountCents.',
  })
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  @Max(MAX_TOPUP_USD, {
    message: 'Maximum top-up amount is $10,000.00 per transaction.',
  })
  amountUsd?: number;

  @ApiPropertyOptional({
    example: 2500,
    minimum: 1,
    maximum: MAX_TOPUP_CENTS,
    description: 'Amount in cents (e.g. 2500 = $25.00, max 1,000,000 cents / $10,000.00).',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_TOPUP_CENTS, {
    message: 'Maximum top-up amount is $10,000.00 (1,000,000 cents) per transaction.',
  })
  amountCents?: number;

  @ApiPropertyOptional({ example: 'Manual bank transfer top-up' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class UpdateUserAdminDto {
  @ApiPropertyOptional({ enum: ['free', 'pro', 'business'] })
  @IsOptional()
  @IsString()
  planId?: string;

  @ApiPropertyOptional({ enum: ['user', 'admin'] })
  @IsOptional()
  @IsIn(['user', 'admin'])
  role?: 'user' | 'admin';

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: false, description: 'Reset monthly chars_used & requests_used to 0' })
  @IsOptional()
  @IsBoolean()
  resetUsage?: boolean;
}

export class UpdatePlanAdminDto {
  @ApiPropertyOptional({ example: 1900 })
  @IsOptional()
  @IsInt()
  @Min(0)
  priceMonthlyCents?: number;

  @ApiPropertyOptional({ example: 250000 })
  @IsOptional()
  @IsInt()
  @Min(100)
  monthlyCharLimit?: number;

  @ApiPropertyOptional({ example: 60 })
  @IsOptional()
  @IsInt()
  @Min(1)
  rpmLimit?: number;

  @ApiPropertyOptional({ example: 5000 })
  @IsOptional()
  @IsInt()
  @Min(100)
  maxCharsPerRequest?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxApiKeys?: number;

  @ApiPropertyOptional({ example: 'For creators and production apps' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];
}
