import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { ApplicationProtectedFieldGuard } from './application-intake.controller';
import {
  findProtectedField,
  PROTECTED_APPLICATION_FIELDS,
} from './application-intake-policy.helper';
import { ApplicationIntakeService } from './application-intake.service';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import type { AuthorizationSnapshot } from './authorization-snapshot.helper';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { AuthCeremoniesSubmitApplicationDto } from './dto/auth-ceremonies-application.dto';

// FR-005 (BP-APPLICATION-SUBMIT-001): one minimum-data application with stable
// identity; protected fields absent; duplicates and lost responses create one
// visible application; no principal, guardian, payer or membership is created.

const TENANT = '10000000-0000-4000-8000-000000000005';
const SCHOOL = '20000000-0000-4000-8000-000000000005';
const ACTOR = '30000000-0000-4000-8000-000000000005';

const DTO = {
  organization_id: SCHOOL,
  intended_period: '2027-T1',
  applicant_given_name: 'Ama',
  applicant_family_name: 'Mensah',
  applicant_date_of_birth: '2016-03-01',
  contact_email: 'family@example.org',
  intent_id: 'intent-app-0001',
};

const snapshot = (caps: string[]): AuthorizationSnapshot =>
  Object.freeze({
    subjectId: ACTOR,
    tenantId: TENANT,
    leafSchoolId: SCHOOL,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal1',
    revoked: false,
    capabilities: new Set(caps),
    takenAt: 'now',
  });

function harness() {
  const intakes: Array<{ id: string; contact: string; dup: boolean }> = [];
  const effects = new Map<string, { digest: string; ref: string | null }>();
  const touched: string[] = [];
  const tx = {
    $queryRaw: async (sql: {
      strings: readonly string[];
      values: unknown[];
    }) => {
      const t = sql.strings.join('?');
      const v = sql.values;
      if (t.includes('auth_ceremony_effects') && t.includes('INSERT')) {
        const k = v.slice(0, 4).join('|');
        if (effects.has(k)) return [];
        effects.set(k, { digest: String(v[4]), ref: null });
        return [{ id: 'e' }];
      }
      if (t.includes('auth_ceremony_effects') && t.includes('SELECT')) {
        const e = effects.get(v.slice(0, 4).join('|'));
        return e ? [{ effect_digest: e.digest, result_ref: e.ref }] : [];
      }
      if (t.includes('auth_ceremony_effects') && t.includes('UPDATE')) {
        const e = effects.get(v.slice(1, 5).join('|'));
        if (e) e.ref = String(v[0]);
        return [];
      }
      if (t.includes('SELECT id FROM public.applications_intake')) {
        return intakes
          .filter((i) => i.contact === v[2])
          .map((i) => ({ id: i.id }));
      }
      if (t.includes('INSERT INTO public.applications_intake')) {
        const id = `a${intakes.length + 1}`;
        intakes.push({ id, contact: String(v[8]), dup: Boolean(v[10]) });
        return [{ id }];
      }
      touched.push(t);
      return [];
    },
    audit_logs: { create: async () => ({}) },
  };
  const prisma = {
    ...tx,
    $transaction: async (fn: (t: unknown) => unknown) => fn(tx),
  } as unknown as PrismaService;
  const svc = new ApplicationIntakeService(
    prisma,
    new AuthorizationSnapshotService(prisma),
  );
  return { svc, intakes, touched };
}

describe('FR-005 minimum-data application intake', () => {
  it('stays disabled in FIRST_SCHOOL_PORTAL_V1', () => {
    expect(
      isCeremonyRowAdmitted('BP-APPLICATION-SUBMIT-001', {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
      }),
    ).toBe(false);
  });

  it('a lost response replays the same reference; one application exists', async () => {
    const h = harness();
    const s = snapshot(['application.submit']);
    const a = await h.svc.submit(s, DTO);
    const b = await h.svc.submit(s, DTO);
    expect(b).toEqual(a);
    expect(h.intakes).toHaveLength(1);
  });

  it('answers a duplicate contact identically and flags it for scoped review', async () => {
    const h = harness();
    const s = snapshot(['application.submit']);
    const first = await h.svc.submit(s, DTO);
    const second = await h.svc.submit(s, {
      ...DTO,
      intent_id: 'intent-app-0002',
      applicant_given_name: 'Kofi',
    });
    expect(Object.keys(second)).toEqual(Object.keys(first));
    expect(second.received).toBe(true);
    expect(h.intakes.map((i) => i.dup)).toEqual([false, true]);
  });

  it('creates no principal, guardian, payer or membership row', async () => {
    const h = harness();
    await h.svc.submit(snapshot(['application.submit']), DTO);
    expect(h.touched.join(' ')).not.toMatch(
      /users|guardian|payer|membership|user_roles/,
    );
  });

  it('refuses without the exact capability (deny-by-default)', async () => {
    await expect(harness().svc.submit(snapshot([]), DTO)).rejects.toMatchObject(
      {
        response: { code: ErrorCode.AUTH_CAPABILITY_DENIED },
      },
    );
  });

  it('refuses a snapshot without a tenant (403) instead of coercing it to a denial input', async () => {
    const h = harness();
    const tenantless = Object.freeze({
      ...snapshot(['application.submit']),
      tenantId: null,
    } as AuthorizationSnapshot);
    await expect(h.svc.submit(tenantless, DTO)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it.each(PROTECTED_APPLICATION_FIELDS.map((f) => [f]))(
    'refuses protected field %s before validation',
    (field) => {
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ body: { ...DTO, details: { [field]: 'x' } } }),
        }),
      };
      expect(() =>
        new ApplicationProtectedFieldGuard().canActivate(
          ctx as unknown as ExecutionContext,
        ),
      ).toThrow(
        expect.objectContaining({
          code: ErrorCode.APPLICATION_FIELD_PROTECTED,
        }),
      );
    },
  );

  it('rejects unknown and attachment fields through the whitelist', () => {
    const dto = plainToInstance(AuthCeremoniesSubmitApplicationDto, {
      ...DTO,
      attachment_ids: ['x'],
    });
    const errors = validateSync(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('attachment_ids');
    expect(findProtectedField(DTO)).toBeNull();
  });
});
