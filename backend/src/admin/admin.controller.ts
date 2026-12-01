import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminGuard } from '../auth/admin.guard';
import { JwtAuthGuard, type RequestWithAuth } from '../auth/auth.guard';
import { TopUpDto, UpdatePlanAdminDto, UpdateUserAdminDto } from './admin.dto';
import { AdminService } from './admin.service';

@ApiTags('Admin Panel')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get platform-wide revenue, user, and TTS usage statistics' })
  getStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('users')
  @ApiOperation({ summary: 'List/search all users with balances, plans, and usage' })
  listUsers(
    @Query('search') search?: string,
    @Query('planId') planId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.adminService.listUsers({
      search,
      planId,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get detailed profile, API keys, transactions, and TTS history for a user' })
  getUser(@Param('id') id: string) {
    return this.adminService.getUserDetails(id);
  }

  @Post('users/:id/topup')
  @ApiOperation({ summary: 'Top up a user wallet balance (USD or cents)' })
  topUpUser(
    @Req() req: RequestWithAuth,
    @Param('id') userId: string,
    @Body() dto: TopUpDto,
  ) {
    return this.adminService.topUpUser(req.auth!.user.id, userId, dto);
  }

  @Post('users/:id/debit')
  @ApiOperation({ summary: 'Debit/adjust a user wallet balance' })
  debitUser(
    @Req() req: RequestWithAuth,
    @Param('id') userId: string,
    @Body() dto: TopUpDto,
  ) {
    return this.adminService.debitUser(req.auth!.user.id, userId, dto);
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Update user plan, role, active status, or reset monthly usage' })
  updateUser(
    @Req() req: RequestWithAuth,
    @Param('id') userId: string,
    @Body() dto: UpdateUserAdminDto,
  ) {
    return this.adminService.updateUser(userId, dto, req.auth!.user.id);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'List all wallet top-ups, debits, and plan purchases' })
  listTransactions(
    @Query('userId') userId?: string,
    @Query('type') type?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.adminService.listTransactions({
      userId,
      type,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get('plans')
  @ApiOperation({ summary: 'List all pricing plans with full configuration' })
  listPlans() {
    return { plans: this.adminService.listPlans() };
  }

  @Patch('plans/:id')
  @ApiOperation({ summary: 'Update pricing, character limits, or rate limits of a plan' })
  updatePlan(@Param('id') planId: string, @Body() dto: UpdatePlanAdminDto) {
    return this.adminService.updatePlan(planId, dto);
  }

  @Get('generations')
  @ApiOperation({ summary: 'List recent TTS generations across all users' })
  listGenerations(
    @Query('userId') userId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.adminService.listGenerations({
      userId,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }
}
