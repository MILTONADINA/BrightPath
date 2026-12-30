import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { TrialLifecycleAccess } from '../tenancy-lifecycle/trial-lifecycle-access.helper';
import {
  readTrialAccount,
  readTrialAccounts,
} from '../tenancy-lifecycle/trial-lifecycle-sql.helper';
import {
  requireTrialWrite,
  trialAccessAt,
  type TrialAccess,
} from '../tenancy-lifecycle/trial-lifecycle-state.helper';
import type {
  TrialClock,
  TrialScope,
  TrialSql,
} from '../tenancy-lifecycle/trial-lifecycle.port';

export const SCHOOL_STANDING = Symbol('SCHOOL_STANDING');

/** INV-AUTHZ-555: one lock-free, write-free snapshot per request, never shared
 * between requests. Scope is the authenticated tenant and its trial school. */
export class SchoolStanding {
  private readonly scopes = new WeakMap<object, Promise<TrialScope | null>>();
  private readonly access: TrialLifecycleAccess;
  private readonly sql: TrialSql;

  constructor(
    db: Pick<PrismaService, '$queryRaw'>,
    private readonly admission: { assertPractice(): void },
    readonly clock: TrialClock = { now: () => new Date() },
  ) {
    this.sql = {
      query: <T extends object>(statement: Prisma.Sql) =>
        db.$queryRaw<T[]>(statement),
    };
    this.access = new TrialLifecycleAccess(
      {
        read: async (scope) => {
          const account = await readTrialAccount(this.sql, scope);
          if (!account) throw new Error('TRIAL_SCOPE_UNAVAILABLE');
          return { access: trialAccessAt(account, this.clock.now()) };
        },
      },
      clock,
    );
  }

  active(): boolean {
    try {
      this.admission.assertPractice();
      return true;
    } catch {
      return false;
    }
  }

  /** Null when the tenant holds no self sign-up trial record. */
  async snapshot(
    request: object,
    tenantId: string,
  ): Promise<Readonly<TrialAccess> | null> {
    let held = this.scopes.get(request);
    if (!held) {
      held = this.scope(tenantId);
      this.scopes.set(request, held);
    }
    const scope = await held;
    if (!scope) return null;
    if (scope.tenantId !== tenantId) throw new Error('TRIAL_SCOPE_UNAVAILABLE');
    return this.access.forRequest(request, scope);
  }

  /** Ledger BM-262: the trial of a school the operator provisioned, honoured in
   * every runtime (PROVISIONAL). Null when the tenant holds none; a practice
   * sign-up record stays inert outside practice. */
  async provisionedSnapshot(
    request: object,
    tenantId: string,
  ): Promise<Readonly<TrialAccess> | null> {
    const rows = await this.sql.query<{ school_id: string }>(Prisma.sql`
      SELECT l.school_id FROM public.school_trial_lifecycle l
      WHERE l.tenant_id = ${tenantId}::uuid AND EXISTS (
        SELECT 1 FROM public.tenant_provisioning_intents i
        WHERE i.tenant_id = l.tenant_id)`);
    if (rows.length !== 1) return null;
    const scope = { tenantId, schoolId: rows[0].school_id };
    return this.access.forRequest(request, scope);
  }

  /** INV-AUTHZ-559: a write no signed-in user makes. The tenant comes from the
   * authenticated provider account, never from the message. */
  async requireSystemWrite(tenantId: string): Promise<void> {
    if (!this.active()) return;
    const access = await this.snapshot({}, tenantId);
    if (access) requireTrialWrite(access, this.clock.now());
  }

  /** INV-AUTHZ-563: the tenants whose outbound notices and new scheduled work
   * are held. Empty where practice sign-up is not admitted. */
  async writeBlockedTenants(): Promise<string[]> {
    if (!this.active()) return [];
    const now = this.clock.now();
    return (await readTrialAccounts(this.sql))
      .filter((account) => {
        const access = trialAccessAt(account, now);
        return !access.mayWrite || now.getTime() >= access.validUntilMs;
      })
      .map((account) => account.tenantId);
  }

  private async scope(tenantId: string): Promise<TrialScope | null> {
    const rows = await this.sql.query<{ school_id: string }>(Prisma.sql`
      SELECT school_id FROM public.school_trial_lifecycle WHERE tenant_id = ${tenantId}::uuid`);
    return rows.length === 1 ? { tenantId, schoolId: rows[0].school_id } : null;
  }
}
