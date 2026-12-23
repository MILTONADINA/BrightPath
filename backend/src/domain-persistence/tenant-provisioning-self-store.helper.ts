import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { readConfirmedProviderEmail } from '../auth/confirmed-provider-email.helper';
import { declareProfileTenantBinding } from '../common/profile-tenant-binding.helper';
import { requireCountryPreset } from './tenant-provisioning-aggregate.helper';
import { grantSignupFounder } from '../school-signup/school-signup-grant.helper';
import { requireSignupResult } from '../school-signup/school-signup-result.helper';
import type {
  SchoolSignupStore,
  SignupIdentityPort,
  SignupPolicy,
  SignupReplay,
  SignupTransaction,
  SignupGrantAuthorityPort,
  SignupFounderIssuerPort,
} from '../school-signup/school-signup.ports';

/** PUBLICATION/PRE_PRINCIPAL candidate: all lookup scope is server-derived.
 * Policy/decision and duplicate checks are deny/flag-only control-plane reads;
 * no other school's id, row or count is returned to the applicant.
 */
export const providerSignupIdentity: SignupIdentityPort<Prisma.TransactionClient> =
  {
    confirmedEmail: readConfirmedProviderEmail,
  };

export function prismaSchoolSignupStore(
  prisma: Pick<PrismaService, '$transaction'>,
  authority:
    | SignupGrantAuthorityPort<Prisma.TransactionClient>
    | SignupFounderIssuerPort<Prisma.TransactionClient>,
): SchoolSignupStore<Prisma.TransactionClient> {
  return {
    transaction: (work) =>
      prisma.$transaction((tx) => work(signupTransaction(tx, authority))),
  };
}

export function signupTransaction(
  tx: Prisma.TransactionClient,
  authority:
    | SignupGrantAuthorityPort<Prisma.TransactionClient>
    | SignupFounderIssuerPort<Prisma.TransactionClient>,
): SignupTransaction<Prisma.TransactionClient> {
  return {
    connection: tx,
    async lock(resources) {
      for (const resource of [...resources].sort()) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${resource}, 0))`;
      }
    },
    async replay(subject, idempotencyKey) {
      const rows = await tx.$queryRaw<SignupReplay[]>`
        SELECT request, result FROM public.school_signup_commits
        WHERE founder_subject = ${subject}::uuid AND idempotency_key = ${idempotencyKey} LIMIT 1`;
      if (!rows[0]) return null;
      return {
        request: rows[0].request,
        result: requireSignupResult(rows[0].result),
      };
    },
    async policy() {
      const rows = await tx.$queryRaw<SignupPolicy[]>`
        SELECT version, max_schools_per_person AS "maxSchoolsPerPerson",
          max_schools_per_email AS "maxSchoolsPerEmail", duplicate_name_action AS "duplicateNameAction"
        FROM public.school_signup_policy_versions WHERE effective_from <= transaction_timestamp()
        ORDER BY effective_from DESC, version DESC LIMIT 1`;
      if (!rows[0])
        throw new ServiceUnavailableException(
          'SCHOOL_SIGNUP_POLICY_UNAVAILABLE',
        );
      return rows[0];
    },
    async counts(subject, email) {
      const [counts] = await tx.$queryRaw<
        Array<{ person: number; email: number }>
      >`
        SELECT (SELECT count(DISTINCT tenant_id)::int FROM (
          SELECT tenant_id FROM public.school_signup_commits WHERE founder_subject = ${subject}::uuid
          UNION SELECT tenant_id FROM public.profiles WHERE id = ${subject}::uuid AND tenant_id IS NOT NULL
          UNION SELECT tenant_id FROM public.access_grants WHERE principal_id = ${subject}::uuid
            AND role = 'school_administrator' AND tenant_id IS NOT NULL
        ) owned) AS person,
        (SELECT count(*)::int FROM public.school_signup_commits WHERE verified_email = ${email}) AS email`;
      return counts;
    },
    async decision(subject, email, idempotencyKey) {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT d.id FROM public.school_signup_operator_decisions d
        WHERE d.founder_subject = ${subject}::uuid AND d.verified_email = ${email}
          AND d.idempotency_key = ${idempotencyKey} AND d.expires_at > transaction_timestamp()
          AND NOT EXISTS (SELECT 1 FROM public.school_signup_commits c WHERE c.decision_id = d.id)
        LIMIT 1 FOR UPDATE`;
      return rows[0]?.id ?? null;
    },
    async duplicate(name, country) {
      const rows = await tx.$queryRaw<Array<{ duplicate: boolean }>>`
        SELECT EXISTS (SELECT 1 FROM public.school_signup_commits
          WHERE normalized_name = ${name} AND country_code = ${country}
          UNION ALL SELECT 1 FROM public.schools s
            JOIN public.tenants t ON t.id = s.tenant_id
            WHERE t.country_code = ${country}
              AND lower(btrim(regexp_replace(normalize(s.name, NFKC), '\\s+', ' ', 'g'))) = ${name}
        ) AS duplicate`;
      return rows[0].duplicate;
    },
    async ownDuplicate(subject, email, name, country) {
      // CONTROL_PLANE founder-scoped read: both identities are server-derived.
      const rows = await tx.$queryRaw<Array<{ duplicate: boolean }>>`
        SELECT EXISTS (SELECT 1 FROM public.school_signup_commits
          WHERE (founder_subject = ${subject}::uuid OR verified_email = ${email})
            AND normalized_name = ${name} AND country_code = ${country}) AS duplicate`;
      return rows[0].duplicate;
    },
    async create(input) {
      const preset = await requireCountryPreset(tx, input.country_code);
      const [{ id: signupId }] = await tx.$queryRaw<
        Array<{ id: string }>
      >`SELECT gen_random_uuid() AS id`;
      const tenant = await tx.tenants.create({
        data: {
          name: input.name.trim(),
          type: input.topology === 'group' ? 'group' : 'school',
          slug: `signup-${signupId}`,
          status: 'pending',
          subscription_status: 'pending',
          subscription_tier: null,
          country_code: preset.id,
          country_preset_id: preset.id,
          currency: preset.currency,
          timezone: preset.timezone,
        },
        select: { id: true },
      });
      const root = await tx.organizations.create({
        data: {
          tenant_id: tenant.id,
          name: input.name.trim(),
          type: input.topology === 'group' ? 'group' : 'school',
          parent_organization_id: null,
          is_active: true,
        },
        select: { id: true },
      });
      const leaf =
        input.topology === 'group'
          ? await tx.organizations.create({
              data: {
                tenant_id: tenant.id,
                name: input.name.trim(),
                type: 'school',
                parent_organization_id: root.id,
                is_active: true,
              },
              select: { id: true },
            })
          : root;
      const school = await tx.schools.create({
        data: {
          tenant_id: tenant.id,
          organization_id: leaf.id,
          name: input.name.trim(),
          type: input.institution_type,
          country: input.country_code,
          level: null,
          is_active: true,
        },
        select: { id: true },
      });
      return {
        signupId,
        tenantId: tenant.id,
        rootOrganizationId: root.id,
        organizationId: leaf.id,
        schoolId: school.id,
      };
    },
    async bindFounder(scope, subject) {
      await declareProfileTenantBinding(tx, 'provisioning_create');
      // Never reparent an existing primary profile. Additional-school authority
      // lives in the explicit membership + SCHOOL grant; BFF selection is an integration port.
      const profiles = await tx.$queryRaw<Array<{ tenant_id: string | null }>>`
        SELECT tenant_id FROM public.profiles WHERE id = ${subject}::uuid LIMIT 1 FOR UPDATE`;
      if (!profiles[0])
        throw new ConflictException('SCHOOL_SIGNUP_PROFILE_REQUIRED');
      if (profiles[0].tenant_id === null) {
        const bound = await tx.profiles.updateMany({
          where: { id: subject, tenant_id: null },
          data: {
            tenant_id: scope.tenantId,
            school_id: scope.organizationId,
            organization_id: scope.organizationId,
          },
        });
        if (bound.count !== 1)
          throw new ConflictException('SCHOOL_SIGNUP_MEMBERSHIP_CHANGED');
      }
      await tx.$executeRaw`INSERT INTO public.school_signup_memberships (tenant_id, organization_id, founder_subject)
        VALUES (${scope.tenantId}::uuid, ${scope.organizationId}::uuid, ${subject}::uuid)`;
    },
    grantFounder: async (scope, subject) =>
      'issue' in authority
        ? authority.issue(tx, scope, subject)
        : grantSignupFounder(
            tx,
            scope,
            subject,
            await authority.authorize(tx, scope, subject),
          ),
    async finish(input) {
      const r = input.result;
      await tx.$executeRaw`INSERT INTO public.school_signup_commits
        (id, tenant_id, organization_id, school_id, founder_subject, verified_email, idempotency_key,
         request, policy_version, decision_id, normalized_name, country_code, expected_student_count, result)
        VALUES (${r.signupId}::uuid, ${r.tenantId}::uuid, ${r.organizationId}::uuid, ${r.schoolId}::uuid,
          ${input.subject}::uuid, ${input.email}, ${input.idempotencyKey}, ${input.request}, ${input.policyVersion},
          ${input.decisionId}::uuid, ${input.normalizedName}, ${input.country}, ${input.expectedStudentCount},
          ${JSON.stringify(r)}::jsonb)`;
    },
  };
}
