/**
 * Registration for PASSWORD_RECOVERY_LINK: the only place the purpose is bound
 * to its resolver. Module init runs once per process, and the registry refuses
 * a second binding, so a purpose can never gain a second authority source.
 */
import {
  Inject,
  Injectable,
  type OnModuleInit,
  type Provider,
} from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import { SystemEmailLinkCustody } from '../system-email-link-custody.helper';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import { PasswordRecoveryLinkResolver } from './password-recovery-link.resolver';

export const PASSWORD_RECOVERY_LINK_RESOLVER = Symbol(
  'PASSWORD_RECOVERY_LINK_RESOLVER',
);

@Injectable()
export class PasswordRecoveryLinkResolverRegistration implements OnModuleInit {
  constructor(
    private readonly registry: SystemEmailResolverRegistry,
    @Inject(PASSWORD_RECOVERY_LINK_RESOLVER)
    private readonly resolver: PasswordRecoveryLinkResolver,
  ) {}

  onModuleInit(): void {
    this.registry.register('PASSWORD_RECOVERY_LINK', this.resolver);
  }
}

export const PASSWORD_RECOVERY_LINK_PROVIDERS: Provider[] = [
  {
    provide: PASSWORD_RECOVERY_LINK_RESOLVER,
    inject: [PrismaService, SystemEmailLinkCustody],
    useFactory: (prisma: PrismaService, custody: SystemEmailLinkCustody) =>
      new PasswordRecoveryLinkResolver({ db: prisma, custody }),
  },
  PasswordRecoveryLinkResolverRegistration,
];
