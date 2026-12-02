import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  Param,
  Post,
  Query,
  Req,
  Res,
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
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import type { Response } from 'express';
import { FlexibleAuthGuard, type RequestWithAuth } from '../auth/auth.guard';
import { PlanRateLimitGuard } from '../common/rate-limit.guard';
import { TtsService } from './tts.service';

export class SynthesizeDto {
  @ApiProperty({ example: 'Hello! Welcome to our Text-to-Speech API.' })
  @IsString()
  @MinLength(1)
  text!: string;

  @ApiPropertyOptional({
    example: 'omnivoice',
    enum: ['omnivoice', 'kokoro'],
  })
  @IsOptional()
  @IsString()
  engine?: 'omnivoice' | 'kokoro';

  @ApiPropertyOptional({ example: 'en-us' })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional({ example: 'af_heart' })
  @IsOptional()
  @IsString()
  voice?: string;

  @ApiPropertyOptional({ example: 1.0, minimum: 0.5, maximum: 2.0 })
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(2.0)
  speed?: number;

  @ApiPropertyOptional({ example: 'female', enum: ['male', 'female'] })
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional({
    example: 'young adult',
    enum: ['child', 'teenager', 'young adult', 'middle-aged', 'elderly'],
  })
  @IsOptional()
  @IsString()
  age?: string;

  @ApiPropertyOptional({
    example: 'moderate pitch',
    enum: [
      'very low pitch',
      'low pitch',
      'moderate pitch',
      'high pitch',
      'very high pitch',
    ],
  })
  @IsOptional()
  @IsString()
  pitch?: string;

  @ApiPropertyOptional({ example: 'whisper', enum: ['whisper'] })
  @IsOptional()
  @IsString()
  style?: string;

  @ApiPropertyOptional({ example: 'american accent' })
  @IsOptional()
  @IsString()
  accent?: string;

  @ApiPropertyOptional({ example: 'female, young adult, moderate pitch' })
  @IsOptional()
  @IsString()
  instruct?: string;

  @ApiPropertyOptional({
    example: 'auto',
    enum: [
      'auto',
      'neutral',
      'happy',
      'laughing',
      'angry',
      'sad',
      'crying',
      'excited',
      'surprised',
      'whisper',
      'curious',
    ],
    description:
      'Vocal emotion preset or "auto" to automatically detect emotion and behaviors from text',
  })
  @IsOptional()
  @IsIn([
    'auto',
    'neutral',
    'happy',
    'laughing',
    'angry',
    'sad',
    'crying',
    'excited',
    'surprised',
    'whisper',
    'curious',
  ])
  emotion?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Enable automatic text-based emotion and paralinguistic behavior detection',
  })
  @IsOptional()
  @IsBoolean()
  autoEmotion?: boolean;

  @ApiPropertyOptional({
    example: 0.75,
    minimum: 0,
    maximum: 1,
    description: 'Expressive prosody and acoustic coloring strength (0.0 to 1.0)',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  emotionIntensity?: number;

  @ApiPropertyOptional({
    description: 'Base64-encoded reference audio (or data:audio/...;base64,...) for OmniVoice voice cloning',
  })
  @IsOptional()
  @IsString()
  refAudioBase64?: string;

  @ApiPropertyOptional({
    example: 'Salom, bu mening ovozim.',
    description: 'Optional transcript of the reference audio for OmniVoice voice cloning',
  })
  @IsOptional()
  @IsString()
  refText?: string;

  @ApiPropertyOptional({ example: 'welcome.wav' })
  @IsOptional()
  @IsString()
  filename?: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Marks a voice-library sample preview so it does not clutter user audio history',
  })
  @IsOptional()
  @IsBoolean()
  isPreview?: boolean;

  @ApiPropertyOptional({
    example: 'fast',
    enum: ['standard', 'fast', 'turbo'],
    description: 'Plan-tiered synthesis acceleration mode (Pro unlocks fast, Business unlocks turbo)',
  })
  @IsOptional()
  @IsIn(['standard', 'fast', 'turbo'])
  speedMode?: 'standard' | 'fast' | 'turbo';

  @ApiPropertyOptional({
    example: 'studio',
    enum: ['studio', 'voice_design', 'voice_cloning', 'preview', 'api'],
  })
  @IsOptional()
  @IsIn(['studio', 'voice_design', 'voice_cloning', 'preview', 'api'])
  source?: 'studio' | 'voice_design' | 'voice_cloning' | 'preview' | 'api';
}

@ApiTags('Text-to-Speech')
@Controller()
export class TtsController {
  private readonly logger = new Logger(TtsController.name);

  constructor(private readonly ttsService: TtsService) {}

  @Get('tts/health')
  @ApiOperation({ summary: 'Check TTS engine health' })
  getHealth() {
    return this.ttsService.getStatus();
  }

  @Get('tts/voices')
  @ApiOperation({ summary: 'List all available TTS voices' })
  getVoices() {
    return { voices: this.ttsService.getVoices() };
  }

  @Get('tts/languages')
  @ApiOperation({ summary: 'List all supported TTS languages' })
  getLanguages() {
    return { languages: this.ttsService.getLanguages() };
  }

  @Get('tts/emotions')
  @ApiOperation({ summary: 'List supported TTS emotions and inline vocal behavior tags' })
  getEmotions() {
    return this.ttsService.getEmotions();
  }

  @Post(['tts', 'v1/tts'])
  @UseGuards(FlexibleAuthGuard, PlanRateLimitGuard)
  @ApiBearerAuth()
  @ApiHeader({
    name: 'x-api-key',
    required: false,
    description: 'Developer API key (tts_live_...)',
  })
  @ApiOperation({
    summary: 'Synthesize speech from text (JWT or Developer API Key)',
  })
  async synthesize(
    @Req() req: RequestWithAuth,
    @Body() body: SynthesizeDto,
  ) {
    this.logger.log(
      `POST /tts user=${req.auth!.user.id} auth=${req.auth!.authType} chars=${body.text.length}`,
    );

    const result = await this.ttsService.synthesizeForUser(
      req.auth!,
      body.text,
      {
        engine: body.engine,
        language: body.language,
        voice: body.voice,
        speed: body.speed,
        gender: body.gender,
        age: body.age,
        pitch: body.pitch,
        style: body.style,
        accent: body.accent,
        instruct: body.instruct,
        emotion: body.emotion,
        autoEmotion: body.autoEmotion,
        emotionIntensity: body.emotionIntensity,
        refAudioBase64: body.refAudioBase64,
        refText: body.refText,
        filename: body.filename,
        isPreview: body.isPreview,
        speedMode: body.speedMode,
        source: body.source,
      },
    );

    return {
      message: 'Audio generated successfully',
      ...result,
    };
  }

  @Get('tts/history')
  @UseGuards(FlexibleAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List recent TTS generations for current user' })
  getHistory(@Req() req: RequestWithAuth, @Query('limit') limit?: string) {
    return {
      history: this.ttsService.getHistory(
        req.auth!.user.id,
        limit ? Number(limit) : 50,
      ),
    };
  }

  @Delete('tts/history/:id')
  @UseGuards(FlexibleAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a TTS generation and its audio file' })
  deleteHistory(@Req() req: RequestWithAuth, @Param('id') id: string) {
    return this.ttsService.deleteHistoryItem(req.auth!.user.id, id);
  }

  @Get('tts/audio/:filename')
  @UseGuards(FlexibleAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Stream or download an owned generated WAV file' })
  getAudio(
    @Req() req: RequestWithAuth,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const filePath = this.ttsService.getAudioFilePathForUser(
      filename,
      req.auth!.user.id,
      req.auth!.user.role,
    );
    res.setHeader('Content-Type', 'audio/wav');
    return res.sendFile(filePath);
  }
}
