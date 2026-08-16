import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBankAccountDto } from './dto/bank-account.dto';

type Row = {
  id: string;
  tenant_id: string;
  account_name: string;
  account_number: string;
  bank_name: string;
  branch_code: string | null;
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
      take: 500,
      orderBy: { created_at: 'desc' },
    });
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
    const row = await this.prisma.bank_accounts.create({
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
    return this.toDto(row);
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
