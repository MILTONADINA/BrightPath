import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [EmailService, EmailSenderService, EmailTemplatesService],
  exports: [EmailService],
})
export class EmailModule {}
