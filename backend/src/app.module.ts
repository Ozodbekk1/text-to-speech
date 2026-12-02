import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { PricingModule } from './pricing/pricing.module';
import { SfxModule } from './sfx/sfx.module';
import { TtsModule } from './tts/tts.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    PricingModule,
    ApiKeysModule,
    TtsModule,
    SfxModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
