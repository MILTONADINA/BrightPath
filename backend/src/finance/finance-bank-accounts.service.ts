import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  NotImplementedException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import {
  clearPrimaryBankElection,
  lockPrimaryBankElection,
} from './bank-primary-election.helper';

const MAX_BANK_ACCOUNTS_PER_TENANT = 500;

type Row = {
  id: string;
  tenant_id: string;
  account_name: string;
  account_number: string;
  bank_name: string;
  branch_code: string | null;
  currency: string | null;
  is_primary: boolean | null;
  created_at: Date | null;
};

/**
 * Bank accounts CRUD. The portal's BankAccount.bank_code maps to the column
 * branch_code; balance/last_synced_at aren't stored. Tenant from the JWT.
 * sync + transactions are unavailable until a bank-feed integration exists.
 */
@Injectable()
export class FinanceBankAccountsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private toDto(b: Row) {
    return {
      id: b.id,
      tenant_id: b.tenant_id,
      account_name: b.account_name,
      account_number: b.account_number,
      bank_name: b.bank_name,
      bank_code: b.branch_code ?? undefined,
      currency: b.currency ?? 'KES',
      is_primary: b.is_primary ?? false,
      balance: null,
      balance_available: false,
      balance_source: 'unavailable',
      last_synced_at: null,
      created_at: b.created_at,
    };
  }

  async list(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.bank_accounts.findMany({
      where: { tenant_id: t },
      take: MAX_BANK_ACCOUNTS_PER_TENANT + 1,
      orderBy: { created_at: 'desc' },
    });
    if (rows.length > MAX_BANK_ACCOUNTS_PER_TENANT) {
      throw new ConflictException({
        code: 'BANK_ACCOUNT_INVENTORY_LIMIT_EXCEEDED',
        message: 'The bank-account inventory exceeds its supported limit',
      });
    }
    return rows.map((r) => this.toDto(r as Row));
  }

  async getOne(userId: string, id: string) {
    const t = await this.tenant(userId);
    if (!t) throw new NotFoundException('Bank account not found');
    const row = await this.prisma.bank_accounts.findFirst({
      where: { id, tenant_id: t },
    });
    if (!row) throw new NotFoundException('Bank account not found');
    return this.toDto(row);
  }

  async create(userId: string, dto: CreateBankAccountDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const row = await this.prisma.$transaction(async (tx) => {
      // One cross-process lock makes count + create atomic. The same lock also
      // serializes the primary election, so 500 is a genuine tenant maximum
      // rather than a display cap that concurrent writers can cross.
      await lockPrimaryBankElection(tx, t);
      const accountCount = await tx.bank_accounts.count({
        where: { tenant_id: t },
      });
      if (accountCount >= MAX_BANK_ACCOUNTS_PER_TENANT) {
        throw new ConflictException({
          code: 'BANK_ACCOUNT_LIMIT_REACHED',
          message: 'A tenant may have at most 500 bank accounts',
        });
      }
      if (dto.is_primary) {
        // Clear first so the database uniqueness backstop is never transiently
        // violated. A later create failure rolls this demotion back atomically.
        await clearPrimaryBankElection(tx, t);
      }
      const created = await tx.bank_accounts.create({
        data: {
          tenant_id: t,
          account_name: dto.account_name,
          account_number: dto.account_number,
          bank_name: dto.bank_name,
          branch_code: dto.bank_code ?? null,
          swift_code: dto.swift_code ?? null,
          currency: dto.currency ?? 'KES',
          is_primary: dto.is_primary ?? false,
        },
      });
      return created;
    });
    return this.toDto(row);
  }

  /**
   * Update an EXISTING account in place. Backend Prisma connects as service_role
   * and BYPASSES RLS, so the explicit tenant_id in the WHERE is the only tenant
   * isolation here — an id belonging to another tenant matches zero rows and 404s
   * rather than being updated.
   */
  async update(userId: string, id: string, dto: UpdateBankAccountDto) {
    const t = await this.tenant(userId);
    if (!t) throw new NotFoundException('Bank account not found');
    return this.prisma.$transaction(async (tx) => {
      if (dto.is_primary === true) {
        await lockPrimaryBankElection(tx, t);
        await clearPrimaryBankElection(tx, t, id);
      }
      const data: Prisma.bank_accountsUncheckedUpdateInput = {
        updated_at: new Date(),
      };
      if (dto.account_name !== undefined) data.account_name = dto.account_name;
      if (dto.account_number !== undefined)
        data.account_number = dto.account_number;
      if (dto.bank_name !== undefined) data.bank_name = dto.bank_name;
      if (dto.bank_code !== undefined) data.branch_code = dto.bank_code;
      if (dto.swift_code !== undefined) data.swift_code = dto.swift_code;
      if (dto.currency !== undefined) data.currency = dto.currency;
      if (dto.is_primary !== undefined) data.is_primary = dto.is_primary;

      const claimed = await tx.bank_accounts.updateMany({
        where: { id, tenant_id: t },
        data,
      });
      if (claimed.count === 0)
        throw new NotFoundException('Bank account not found');

      const row = await tx.bank_accounts.findFirst({
        where: { id, tenant_id: t },
      });
      if (!row) throw new NotFoundException('Bank account not found');
      return this.toDto(row);
    });
  }

  /**
   * No bank-feed integration exists yet. Fail honestly with 501 rather than
   * report a false "synced successfully" — there is no balance or transaction
   * source to pull from, so claiming success would be fabricated.
   */
  async sync(userId: string, id: string) {
    await this.getOne(userId, id);
    throw new NotImplementedException({
      code: 'BANK_SYNC_NOT_IMPLEMENTED',
      message:
        'Bank-feed sync is not available. No bank integration is configured.',
    });
  }

  /** No transactions table yet — confirm ownership, then fail explicitly. */
  async transactions(userId: string, id: string) {
    await this.getOne(userId, id);
    throw new NotImplementedException({
      code: 'BANK_TRANSACTIONS_NOT_IMPLEMENTED',
      message:
        'Bank transactions are unavailable. No bank-feed integration is configured.',
    });
  }
}
