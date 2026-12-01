import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminGuard } from './admin.guard';
import { AuthController } from './auth.controller';
import { FlexibleAuthGuard, JwtAuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret:
          process.env.JWT_SECRET ?? 'dev-only-change-me-in-production-secret-key',
        signOptions: {
          expiresIn: (process.env.JWT_EXPIRES_IN ?? '7d') as any,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, FlexibleAuthGuard, AdminGuard],
  exports: [AuthService, JwtAuthGuard, FlexibleAuthGuard, AdminGuard, JwtModule],
})
export class AuthModule {}
