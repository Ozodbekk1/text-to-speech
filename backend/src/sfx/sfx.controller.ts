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
  IsBoolean,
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
import { SfxService, type SfxEngine } from './sfx.service';

export class GenerateSfxDto {
  @ApiProperty({
    example:
      'Gentle rain falling on leaves with distant soft thunder rumble, studio quality',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  prompt!: string;

  @ApiPropertyOptional({
    example: 'audioldm',
    enum: ['audioldm', 'stable_audio'],
  })
  @IsOptional()
  @IsIn(['audioldm', 'stable_audio'])
  engine?: SfxEngine;

  @ApiPropertyOptional({ example: 5.0, minimum: 1.0, maximum: 15.0 })
  @IsOptional()
  @IsNumber()
  @Min(1.0)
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

export class DownloadSfxModelDto {
  @ApiProperty({
    example: 'stable_audio',
    enum: ['audioldm', 'stable_audio', 'all'],
  })
  @IsIn(['audioldm', 'stable_audio', 'all'])
  model!: 'audioldm' | 'stable_audio' | 'all';

  @ApiPropertyOptional({
    description:
      'Optional Hugging Face Read Access Token (hf_...) for gated repositories like stabilityai/stable-audio-open-small',
  })
  @IsOptional()
  @IsString()
  hfToken?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Persist HF_TOKEN in backend/.env when triggered by an admin',
  })
  @IsOptional()
  @IsBoolean()
  saveToken?: boolean;
}

@ApiTags('Sound Effects & Music')
@Controller()
export class SfxController {
  private readonly logger = new Logger(SfxController.name);

  constructor(private readonly sfxService: SfxService) {}

  @Get('sfx/health')
  @ApiOperation({ summary: 'Check Sound Effects & Music neural models status' })
  getHealth() {
    return this.sfxService.getStatus();
  }

  @Get('sfx/presets')
  @ApiOperation({ summary: 'List curated Sound FX, Foley, Ambience & Music presets' })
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
    summary:
      'Generate sound effects, foley, ambience, or music loops via AudioLDM-S-Full-v2 or Stable Audio Open Small',
  })
  async generate(@Req() req: RequestWithAuth, @Body() body: GenerateSfxDto) {
    this.logger.log(
      `POST /sfx user=${req.auth!.user.id} engine=${body.engine ?? 'audioldm'} dur=${body.durationSec ?? 'default'}`,
    );

    const result = await this.sfxService.generateForUser(
      req.auth!,
      body.prompt,
      {
        engine: body.engine,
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

  @Post('sfx/models/download')
  @UseGuards(FlexibleAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Download or activate local weights for AudioLDM-S-Full-v2 or Stable Audio Open Small (using HF_TOKEN)',
  })
  async downloadModel(
    @Req() req: RequestWithAuth,
    @Body() body: DownloadSfxModelDto,
  ) {
    return this.sfxService.downloadModel({
      model: body.model,
      hfToken: body.hfToken,
      saveToken: body.saveToken ?? true,
      isAdmin: req.auth!.user.role === 'admin',
    });
  }
}
