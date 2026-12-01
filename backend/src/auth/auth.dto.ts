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
