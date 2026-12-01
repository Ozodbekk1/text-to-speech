import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Response } from 'express';
import type { RequestWithAuth } from '../auth/auth.guard';

@Injectable()
export class PlanRateLimitGuard implements CanActivate {
  private readonly windows = new Map<string, number[]>();
  private readonly windowMs = 60_000;

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const req = http.getRequest<RequestWithAuth>();
    const res = http.getResponse<Response>();

    const key = req.auth ? `user:${req.auth.user.id}` : `ip:${req.ip ?? 'unknown'}`;
    const limit = req.auth?.plan.rpm_limit ?? 30;

    const now = Date.now();
    const cutoff = now - this.windowMs;
    if (this.windows.size > 1000) {
      for (const [k, ts] of this.windows) {
        const active = ts.filter((t) => t > cutoff);
        if (active.length === 0) this.windows.delete(k);
        else this.windows.set(k, active);
      }
    }
    const timestamps = (this.windows.get(key) ?? []).filter((t) => t > cutoff);

    const remainingBefore = Math.max(0, limit - timestamps.length);
    const resetEpochSec = Math.ceil(
      ((timestamps[0] ?? now) + this.windowMs) / 1000,
    );

    if (timestamps.length >= limit) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((timestamps[0] + this.windowMs - now) / 1000),
      );
      res.setHeader('X-RateLimit-Limit', String(limit));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(resetEpochSec));
      res.setHeader('Retry-After', String(retryAfterSec));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Rate limit exceeded',
          message: `Rate limit of ${limit} requests/minute exceeded for your ${req.auth?.plan.name ?? 'current'} plan. Retry in ${retryAfterSec}s.`,
          retryAfterSec,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    timestamps.push(now);
    this.windows.set(key, timestamps);

    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, remainingBefore - 1)));
    res.setHeader('X-RateLimit-Reset', String(resetEpochSec));

    return true;
  }
}
