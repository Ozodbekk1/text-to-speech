import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class TopUpDto {
  @ApiPropertyOptional({
    example: 25,
    description: 'Amount in USD (e.g. 25 = $25.00). Provide either amountUsd or amountCents.',
  })
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  amountUsd?: number;

  @ApiPropertyOptional({
    example: 2500,
    description: 'Amount in cents (e.g. 2500 = $25.00).',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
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
