import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from '../communication/email/email.module';
import { SignupIntentsService } from './signup-intents.service';
import { SignupIntentsController } from './signup-intents.controller';
import { SecurityContentModule } from '../common/security-content/security-content.module';

/**
 * Pre-tenant signup-intent resume flow. Standalone module so the public,
 * throttled routes are wired independently of the @Global AuthModule.
 */
@Module({
  imports: [PrismaModule, EmailModule, SecurityContentModule],
  providers: [SignupIntentsService],
  controllers: [SignupIntentsController],
  exports: [SignupIntentsService],
})
export class SignupIntentsModule {}
