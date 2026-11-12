import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { explicitCurrencyOrNull } from '../finance/currency-default';
import { Prisma } from '@prisma/client';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

export interface InvoiceRecord {
  id: string;
  tenant_id: string;
  invoice_number: string;
  amount: string;
  currency: string | null;
  status: string;
  due_date: string;
  paid_at?: string;
  billing_period_start: string;
  billing_period_end: string;
  created_at: string;
}

export interface PaymentMethodRecord {
  id: string;
  tenant_id: string;
  type: string;
  is_default: boolean;
  last_four?: string;
  brand?: string;
  expiry_month?: number;
  expiry_year?: number;
  created_at: string;
}

export interface TenantUsageRecord {
  id: string;
  tenant_id: string;
  period_start: string;
  period_end: string;
  student_count: number;
  staff_count: number;
  storage_used_mb: number;
  api_calls: number;
  sms_sent: number;
  email_sent: number;
  created_at: string;
}

const iso = (d: Date | null | undefined): string => d?.toISOString() ?? '';

/**
 * Read-side of the caller tenant's SaaS billing surfaces: subscription invoices,
 * saved payment methods, and usage-metering snapshots. Tenant is always resolved
 * server-side from the JWT (userId → profiles.tenant_id, JWT tenant_id fallback);
 * a tenant-less caller gets well-formed empty results rather than an error.
 */
@Injectable()
export class OrganizationBillingReadService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(
    userId: string,
    jwtTenantId?: string,
  ): Promise<string | null> {
    if (jwtTenantId) return jwtTenantId;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** The caller tenant's subscription invoices, newest first. */
  async listInvoices(
    userId: string,
    jwtTenantId?: string,
  ): Promise<InvoiceRecord[]> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return [];
    const rows = await this.prisma.subscription_invoices.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 1000,
      omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
    });
    return rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      invoice_number: r.invoice_number,
      amount: new Prisma.Decimal(r.total_amount ?? r.amount).toFixed(2),
      // FR-009: the row's own unit, or null when unrecorded — never USD.
      currency: explicitCurrencyOrNull(r.currency),
      status: r.status ?? 'draft',
      due_date: iso(r.due_date),
      ...(r.paid_at ? { paid_at: iso(r.paid_at) } : {}),
      billing_period_start: iso(r.billing_period_start),
      billing_period_end: iso(r.billing_period_end),
      created_at: iso(r.created_at),
    }));
  }

  /** Live (non-deleted) payment methods for the caller tenant. */
  async listPaymentMethods(
    userId: string,
    jwtTenantId?: string,
  ): Promise<PaymentMethodRecord[]> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return [];
    const rows = await this.prisma.tenant_payment_methods.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
      orderBy: [{ is_default: 'desc' }, { created_at: 'desc' }],
      take: 1000,
    });
    return rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      type: r.type,
      is_default: r.is_default,
      ...(r.last_four ? { last_four: r.last_four } : {}),
      ...(r.brand ? { brand: r.brand } : {}),
      ...(r.expiry_month != null ? { expiry_month: r.expiry_month } : {}),
      ...(r.expiry_year != null ? { expiry_year: r.expiry_year } : {}),
      created_at: iso(r.created_at),
    }));
  }

  /**
   * Usage-metering snapshots for the caller tenant, optionally bounded by
   * snapshot date. `tenant_usage_snapshots` stores a single point-in-time date
   * (snapshot_date), so both period_start and period_end map to it.
   */
  async listUsage(
    userId: string,
    jwtTenantId?: string,
    periodStart?: string,
    periodEnd?: string,
  ): Promise<TenantUsageRecord[]> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return [];
    const rows = await this.prisma.tenant_usage_snapshots.findMany({
      where: {
        tenant_id: tenantId,
        ...(periodStart || periodEnd
          ? {
              snapshot_date: {
                ...(periodStart ? { gte: new Date(periodStart) } : {}),
                ...(periodEnd ? { lte: new Date(periodEnd) } : {}),
              },
            }
          : {}),
      },
      orderBy: { snapshot_date: 'desc' },
      take: 1000,
    });
    return rows.map((r) => this.toUsage(r));
  }

  /** The caller tenant's most recent usage snapshot (or null when none). */
  async currentUsage(
    userId: string,
    jwtTenantId?: string,
  ): Promise<TenantUsageRecord | null> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return null;
    const row = await this.prisma.tenant_usage_snapshots.findFirst({
      where: { tenant_id: tenantId },
      orderBy: { snapshot_date: 'desc' },
    });
    return row ? this.toUsage(row) : null;
  }

  private toUsage(r: {
    id: string;
    tenant_id: string;
    snapshot_date: Date;
    active_students: number;
    active_staff: number;
    storage_used_mb: number;
    api_calls: number;
    sms_sent: number;
    email_sent: number;
    created_at: Date;
  }): TenantUsageRecord {
    const date = iso(r.snapshot_date);
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      period_start: date,
      period_end: date,
      student_count: r.active_students,
      staff_count: r.active_staff,
      storage_used_mb: r.storage_used_mb,
      api_calls: r.api_calls,
      sms_sent: r.sms_sent,
      email_sent: r.email_sent,
      created_at: iso(r.created_at),
    };
  }
}
