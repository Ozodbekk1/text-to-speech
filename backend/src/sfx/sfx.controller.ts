import {
  Body,
  Controller,
  Get,
  Logger,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { FlexibleAuthGuard, type RequestWithAuth } from '../auth/auth.guard';
import { PlanRateLimitGuard } from '../common/rate-limit.guard';
import { type SfxEngine, SfxService } from './sfx.service';

export class GenerateSfxDto {
  @ApiProperty({
    example:
      'Gentle rain falling on forest leaves with soft distant thunder rumble',
    maxLength: 500,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  prompt!: string;

  @ApiPropertyOptional({
    example: 'audioldm',
    enum: ['audioldm'],
  })
  @IsOptional()
  @IsIn(['audioldm'])
  engine?: SfxEngine;

  @ApiPropertyOptional({ example: 5.0, minimum: 2.0, maximum: 15.0 })
  @IsOptional()
  @IsNumber()
  @Min(2.0)
  @Max(15.0)
  durationSec?: number;

  @ApiPropertyOptional({ example: 15, minimum: 4, maximum: 60 })
  @IsOptional()
  @IsInt()
  @Min(4)
  @Max(60)
  steps?: number;

  @ApiPropertyOptional({ example: 2.5, minimum: 0.5, maximum: 12.0 })
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(12.0)
  guidanceScale?: number;

  @ApiPropertyOptional({
    example: 'Low quality, muffled, distorted, static noise',
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  negativePrompt?: string;

  @ApiPropertyOptional({ example: 42 })
  @IsOptional()
  @IsInt()
  seed?: number;

  @ApiPropertyOptional({
    example: 'fast',
    enum: ['standard', 'fast', 'turbo'],
  })
  @IsOptional()
  @IsIn(['standard', 'fast', 'turbo'])
  speedMode?: 'standard' | 'fast' | 'turbo';

  @ApiPropertyOptional({ example: 'rain_ambience.wav' })
  @IsOptional()
  @IsString()
  filename?: string;
}

@ApiTags('Sound Effects')
@Controller()
export class SfxController {
  private readonly logger = new Logger(SfxController.name);

  constructor(private readonly sfxService: SfxService) {}

  @Get('sfx/health')
  @ApiOperation({ summary: 'Check Voiceone FX neural model status' })
  getHealth() {
    return this.sfxService.getStatus();
  }

  @Get('sfx/presets')
  @ApiOperation({ summary: 'List curated Sound FX, Foley & Ambience presets' })
  getPresets() {
    return this.sfxService.getPresets();
  }

  @Post(['sfx', 'v1/sfx'])
  @UseGuards(FlexibleAuthGuard, PlanRateLimitGuard)
  @ApiBearerAuth()
  @ApiHeader({
    name: 'x-api-key',
    required: false,
    description: 'Developer API key (tts_live_...)',
  })
  @ApiOperation({
    summary: 'Generate realistic sound effects, foley, and ambience via Voiceone FX',
  })
  async generate(@Req() req: RequestWithAuth, @Body() body: GenerateSfxDto) {
    this.logger.log(
      `POST /sfx user=${req.auth!.user.id} dur=${body.durationSec ?? 'default'}`,
    );

    const result = await this.sfxService.generateForUser(
      req.auth!,
      body.prompt,
      {
        engine: 'audioldm',
        durationSec: body.durationSec,
        steps: body.steps,
        guidanceScale: body.guidanceScale,
        negativePrompt: body.negativePrompt,
        seed: body.seed,
        speedMode: body.speedMode,
        filename: body.filename,
      },
    );

    return {
      message: 'Sound generated successfully',
      ...result,
    };
  }
}
