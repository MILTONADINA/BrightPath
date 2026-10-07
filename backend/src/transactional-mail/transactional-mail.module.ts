import { Global, Module } from '@nestjs/common';
import { EmailService } from '../communication/email/email.service';
import { EmailModule } from '../communication/email/email.module';
import { CaptureMailAdapter } from './adapters/capture-mail.adapter';
import { DisabledMailAdapter } from './adapters/disabled-mail.adapter';
import { ResendMailAdapter } from './adapters/resend-mail.adapter';
import {
  loadTransactionalMailConfig,
  TRANSACTIONAL_MAIL_CONFIG,
  TRANSACTIONAL_MAIL_ORIGIN,
  type TransactionalMailConfig,
} from './transactional-mail.config';
import {
  TRANSACTIONAL_MAIL_PORT,
  type TransactionalMailPort,
} from './transactional-mail.port';
import { TransactionalMailService } from './transactional-mail.service';

export function createTransactionalMailPort(
  config: TransactionalMailConfig,
  email: Pick<EmailService, 'sendEmail'>,
): TransactionalMailPort {
  switch (config.provider) {
    case 'capture':
      return new CaptureMailAdapter();
    case 'resend':
      return new ResendMailAdapter(email, config.from as string);
    default:
      return new DisabledMailAdapter();
  }
}

/**
 * INV-SEC-031. Global so account setup, invitation and recovery callers share
 * the single operation. With TRANSACTIONAL_MAIL_PROVIDER unset the disabled
 * adapter is bound and no mail is sent or simulated.
 */
@Global()
@Module({
  imports: [EmailModule],
  providers: [
    {
      provide: TRANSACTIONAL_MAIL_CONFIG,
      useFactory: () => loadTransactionalMailConfig(process.env),
    },
    {
      provide: TRANSACTIONAL_MAIL_PORT,
      inject: [TRANSACTIONAL_MAIL_CONFIG, EmailService],
      useFactory: createTransactionalMailPort,
    },
    {
      provide: TRANSACTIONAL_MAIL_ORIGIN,
      inject: [TRANSACTIONAL_MAIL_CONFIG],
      useFactory: (config: TransactionalMailConfig) => config.origin,
    },
    TransactionalMailService,
  ],
  exports: [TransactionalMailService],
})
export class TransactionalMailModule {}
