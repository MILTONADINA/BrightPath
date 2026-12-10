/**
 * Registration for ACCOUNT_SETUP_LINK: the only place the purpose is bound to
 * its resolver. Module init runs once per process, and the registry refuses a
 * second binding, so a purpose can never gain a second authority source.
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
import { AccountSetupLinkResolver } from './account-setup-link.resolver';

export const ACCOUNT_SETUP_LINK_RESOLVER = Symbol(
  'ACCOUNT_SETUP_LINK_RESOLVER',
);

@Injectable()
export class AccountSetupLinkResolverRegistration implements OnModuleInit {
  constructor(
    private readonly registry: SystemEmailResolverRegistry,
    @Inject(ACCOUNT_SETUP_LINK_RESOLVER)
    private readonly resolver: AccountSetupLinkResolver,
  ) {}

  onModuleInit(): void {
    this.registry.register('ACCOUNT_SETUP_LINK', this.resolver);
  }
}

export const ACCOUNT_SETUP_LINK_PROVIDERS: Provider[] = [
  {
    provide: ACCOUNT_SETUP_LINK_RESOLVER,
    inject: [PrismaService, SystemEmailLinkCustody],
    useFactory: (prisma: PrismaService, custody: SystemEmailLinkCustody) =>
      new AccountSetupLinkResolver(
        { db: prisma, custody },
        { db: prisma, custody },
      ),
  },
  AccountSetupLinkResolverRegistration,
];
