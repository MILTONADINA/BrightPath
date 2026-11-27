import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DIAGNOSTICS_ADMISSION_ITEMS,
  DiagnosticsAdmissionItem,
  DiagnosticsProfile,
} from '../graph-provider-data-exchange-diagnostics-helper';
import {
  diagnosticsEnvironment,
  diagnosticsProfileStore,
} from './diagnostics-profile.store';

/** How often the stored profile and kill switch are re-read (no redeploy needed). */
export const DIAGNOSTICS_PROFILE_REFRESH_MS = 60_000;

export interface DiagnosticsProfileRow {
  environment: string;
  provider: string;
  enabled: boolean;
  kill_switch: boolean;
  field_allowlist: string[];
  sampling: { toString(): string } | number;
  region: string | null;
  retention_days: number | null;
  admission: unknown;
  approved_by: string | null;
}

export function toDiagnosticsProfile(
  row: DiagnosticsProfileRow,
): DiagnosticsProfile {
  const raw =
    row.admission && typeof row.admission === 'object'
      ? (row.admission as Record<string, unknown>)
      : {};
  const admission: Partial<Record<DiagnosticsAdmissionItem, string>> = {};
  for (const key of DIAGNOSTICS_ADMISSION_ITEMS) {
    const v = raw[key];
    if (typeof v === 'string') admission[key] = v;
  }
  return {
    environment: row.environment,
    provider: row.provider,
    enabled: row.enabled,
    killSwitch: row.kill_switch,
    fieldAllowlist: row.field_allowlist,
    sampling: Number(row.sampling.toString()),
    region: row.region,
    retentionDays: row.retention_days,
    approvedBy: row.approved_by,
    admission,
  };
}

/**
 * Keeps diagnosticsProfileStore in step with the control-plane row for this
 * environment. Absent row or read failure = no profile = nothing transmitted.
 */
@Injectable()
export class DiagnosticsProfileRefresherService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(DiagnosticsProfileRefresherService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.refresh();
    this.timer = setInterval(() => {
      void this.refresh();
    }, DIAGNOSTICS_PROFILE_REFRESH_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async refresh(): Promise<void> {
    try {
      const row = await this.prisma.diagnostics_profiles.findUnique({
        where: { environment: diagnosticsEnvironment() },
      });
      diagnosticsProfileStore.set(row ? toDiagnosticsProfile(row) : null);
    } catch {
      diagnosticsProfileStore.clear();
      this.logger.warn('Diagnostics profile unreadable; diagnostics disabled');
    }
  }
}
