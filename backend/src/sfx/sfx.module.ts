import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { SfxController } from './sfx.controller';
import { SfxService } from './sfx.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [SfxController],
  providers: [SfxService],
  exports: [SfxService],
})
export class SfxModule {}
