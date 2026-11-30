import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsString } from 'class-validator';
import { JwtAuthGuard, type RequestWithAuth } from '../auth/auth.guard';
import { PricingService } from './pricing.service';

class SubscribeDto {
  @ApiProperty({ example: 'pro', enum: ['free', 'pro', 'business'] })
  @IsString()
  @IsIn(['free', 'pro', 'business'])
  planId!: string;
}

@ApiTags('Pricing & Billing')
@Controller()
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Get('pricing/plans')
  @ApiOperation({ summary: 'List all available TTS pricing tiers' })
  listPlans() {
    return { plans: this.pricingService.listPlans() };
  }

  @Get('billing/usage')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current billing period character usage, wallet balance, and limits',
  })
  getUsage(@Req() req: RequestWithAuth) {
    return this.pricingService.getUsage(req.auth!.user.id);
  }

  @Get('billing/transactions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user wallet top-up and plan purchase history' })
  getTransactions(@Req() req: RequestWithAuth, @Query('limit') limit?: string) {
    return {
      transactions: this.pricingService.getMyTransactions(
        req.auth!.user.id,
        limit ? Number(limit) : 50,
      ),
    };
  }

  @Post('billing/subscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Switch or upgrade subscription plan' })
  subscribe(@Req() req: RequestWithAuth, @Body() dto: SubscribeDto) {
    return this.pricingService.subscribe(req.auth!.user.id, dto.planId);
  }
}
