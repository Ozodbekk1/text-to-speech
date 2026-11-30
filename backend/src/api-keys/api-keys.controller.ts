import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { JwtAuthGuard, type RequestWithAuth } from '../auth/auth.guard';
import { ApiKeysService } from './api-keys.service';

class CreateApiKeyDto {
  @ApiProperty({ example: 'Production Mobile App' })
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!: string;
}

@ApiTags('Developer API Keys')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api-keys')
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  @ApiOperation({ summary: 'Generate a new developer API key (shown once)' })
  create(@Req() req: RequestWithAuth, @Body() dto: CreateApiKeyDto) {
    return this.apiKeysService.createKey(req.auth!.user.id, dto.name);
  }

  @Get()
  @ApiOperation({ summary: 'List all developer API keys for current user' })
  list(@Req() req: RequestWithAuth) {
    return { apiKeys: this.apiKeysService.listKeys(req.auth!.user.id) };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Revoke a developer API key' })
  revoke(@Req() req: RequestWithAuth, @Param('id') id: string) {
    return this.apiKeysService.revokeKey(req.auth!.user.id, id);
  }
}
