import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'dev@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPass123!', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ example: 'Alex Developer' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'dev@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPass123!' })
  @IsString()
  @MinLength(1)
  password!: string;
}

export class GoogleCallbackDto {
  @ApiProperty({ description: 'Authorization code returned by Google OAuth' })
  @IsString()
  @MinLength(1)
  @MaxLength(2048)
  code!: string;

  @ApiProperty({ description: 'Redirect URI used during authorization' })
  @IsString()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  redirectUri!: string;

  @ApiPropertyOptional({ description: 'PKCE code verifier (RFC 7636)' })
  @IsOptional()
  @IsString()
  @MinLength(43)
  @MaxLength(128)
  codeVerifier?: string;
}

export class UpdateProfileDto {
  @ApiProperty({ example: 'Alex Developer', minLength: 2, maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional({
    example: 'https://example.com/avatar.png',
    description:
      'Avatar image URL or base64 data:image/* URI (pass empty string to clear)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(350_000)
  avatarUrl?: string;
}

export class ChangePasswordDto {
  @ApiPropertyOptional({
    description: 'Current password (required for accounts that already have a password)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  currentPassword?: string;

  @ApiProperty({ example: 'NewStrongPass123!', minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}

export class DeleteAccountDto {
  @ApiProperty({ example: 'DELETE', description: 'Must be exact string DELETE' })
  @IsString()
  confirmation!: string;

  @ApiPropertyOptional({
    description: 'Current password (required for accounts that have a password)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}
