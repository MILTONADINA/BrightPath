import { Module } from '@nestjs/common';
import { CsrfController } from './csrf.controller';
import { CsrfGuard } from './csrf.guard';

@Module({
  controllers: [CsrfController],
  providers: [CsrfGuard],
  exports: [CsrfGuard],
})
export class CsrfModule {}
