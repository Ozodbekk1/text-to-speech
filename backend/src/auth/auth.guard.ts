import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { AuthenticatedContext, AuthService } from './auth.service';

export interface RequestWithAuth extends Request {
  auth?: AuthenticatedContext;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithAuth>();
    const token = extractBearer(req);
    if (!token || token.startsWith('tts_')) {
      throw new UnauthorizedException('Valid Bearer JWT token is required.');
    }

    try {
      const payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
      const { user, plan } = this.authService.getUserWithPlan(payload.sub);
      req.auth = { user, plan, apiKeyId: null, authType: 'jwt' };
      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) {
        throw err;
      }
      throw new UnauthorizedException('Invalid or expired JWT token.');
    }
  }
}

@Injectable()
export class FlexibleAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithAuth>();

    const apiKeyHeader = req.headers['x-api-key'];
    const rawApiKey =
      typeof apiKeyHeader === 'string' && apiKeyHeader.trim()
        ? apiKeyHeader.trim()
        : null;

    if (rawApiKey) {
      req.auth = this.authService.validateApiKey(rawApiKey);
      return true;
    }

    const bearer = extractBearer(req);
    if (!bearer) {
      throw new UnauthorizedException(
        'Authentication required. Provide Authorization: Bearer <token> or x-api-key header.',
      );
    }

    if (bearer.startsWith('tts_')) {
      req.auth = this.authService.validateApiKey(bearer);
      return true;
    }

    try {
      const payload = await this.jwtService.verifyAsync<{ sub: string }>(bearer);
      const { user, plan } = this.authService.getUserWithPlan(payload.sub);
      req.auth = { user, plan, apiKeyId: null, authType: 'jwt' };
      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) {
        throw err;
      }
      throw new UnauthorizedException('Invalid or expired credentials.');
    }
  }
}
