import {
  Body,
  Controller,
  Delete,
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
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard, type RequestWithAuth } from '../auth/auth.guard';
import { PricingService, type PlanSwitchMode } from './pricing.service';

class SubscribeDto {
  @ApiProperty({ example: 'pro', enum: ['free', 'pro', 'business'] })
  @IsString()
  @IsIn(['free', 'pro', 'business'])
  planId!: string;

  @ApiPropertyOptional({
    example: 'end_of_period',
    enum: ['end_of_period', 'immediate'],
    description:
      'For high-to-small downgrades: "end_of_period" (default) schedules the switch at the end of the current paid month; "immediate" switches now with prorated refund.',
  })
  @IsOptional()
  @IsString()
  @IsIn(['end_of_period', 'immediate'])
  mode?: PlanSwitchMode;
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
    summary:
      'Get current billing cycle, monthly usage forecast, wallet balance, and scheduled plan changes',
  })
  getUsage(@Req() req: RequestWithAuth) {
    return this.pricingService.getUsage(req.auth!.user.id);
  }

  @Get('billing/estimate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Estimate monthly cost, prorated credit/refund, and API key impact before switching plans',
  })
  estimatePlanChange(
    @Req() req: RequestWithAuth,
    @Query('planId') planId: string,
    @Query('mode') mode?: PlanSwitchMode,
  ) {
    return this.pricingService.estimatePlanChange(
      req.auth!.user.id,
      planId,
      mode === 'immediate' || mode === 'end_of_period' ? mode : undefined,
    );
  }

  @Get('billing/transactions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current user wallet top-up, refund, and plan purchase history',
  })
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
  @ApiOperation({
    summary:
      'Upgrade immediately (with proration) or downgrade (scheduled end-of-month or immediate with prorated refund)',
  })
  subscribe(@Req() req: RequestWithAuth, @Body() dto: SubscribeDto) {
    return this.pricingService.subscribe(
      req.auth!.user.id,
      dto.planId,
      dto.mode,
    );
  }

  @Delete('billing/pending-plan')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancel a scheduled end-of-month plan downgrade',
  })
  cancelPendingPlan(@Req() req: RequestWithAuth) {
    return this.pricingService.cancelPendingPlan(req.auth!.user.id);
  }
}
