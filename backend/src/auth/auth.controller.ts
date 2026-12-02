import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ChangePasswordDto,
  DeleteAccountDto,
  GoogleCallbackDto,
  LoginDto,
  RegisterDto,
  UpdateProfileDto,
} from './auth.dto';
import { JwtAuthGuard, type RequestWithAuth } from './auth.guard';
import { AuthService } from './auth.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new user account (starts on Free plan)' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login and receive a JWT access token' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('google/status')
  @ApiOperation({ summary: 'Check whether Google OAuth login is configured' })
  googleStatus() {
    return this.authService.getGoogleOAuthStatus();
  }

  @Get('google/url')
  @ApiOperation({
    summary: 'Generate a Google OAuth 2.0 authorization URL with PKCE',
  })
  googleUrl(
    @Query('state') state: string,
    @Query('codeChallenge') codeChallenge: string,
    @Query('redirectUri') redirectUri: string,
  ) {
    return this.authService.buildGoogleAuthUrl({
      state,
      codeChallenge,
      redirectUri,
    });
  }

  @Post('google/callback')
  @ApiOperation({
    summary: 'Exchange Google OAuth authorization code for a JWT session',
  })
  googleCallback(@Body() dto: GoogleCallbackDto) {
    return this.authService.authenticateWithGoogle(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile, plan, and usage' })
  me(@Req() req: RequestWithAuth) {
    return {
      user: req.auth!.user,
      plan: {
        ...req.auth!.plan,
        features: JSON.parse(req.auth!.plan.features_json),
      },
    };
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current user profile (name and avatar URL)' })
  updateProfile(@Req() req: RequestWithAuth, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(req.auth!.user.id, dto);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change or set password for the current user' })
  changePassword(@Req() req: RequestWithAuth, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.auth!.user.id, dto);
  }

  @Delete('account')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Permanently delete the current user account' })
  deleteAccount(@Req() req: RequestWithAuth, @Body() dto: DeleteAccountDto) {
    return this.authService.deleteAccount(req.auth!.user.id, dto);
  }
}
