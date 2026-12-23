import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ceremonyDigest } from '../auth/web-ceremonies/ceremony-digest.helper';
import { SignupBudgetsService } from './signup-budgets.service';
import { SignupProgressService } from './signup-progress.service';
import { SignupContinuationService } from './signup-continuation.service';
import { SignupReaperService } from './signup-reaper.service';
import { SignupTrialService } from './signup-trial.service';
import { SignupTestDatabase } from './signup-database.spec-helper';
import type { SignupPolicy } from './signup-policy.helper';
import type {
  SignupDeliveryPort,
  SignupIdentityPort,
} from './signup-safeguards.ports';

let sequence = 0;
export const uuid = () =>
  `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;
export const schema = () =>
  readFileSync(join(__dirname, 'signup-schema.spec-helper.sql'), 'utf8') +
  readFileSync(join(__dirname, 'signup-sms-scope.spec-helper.sql'), 'utf8');
export const policy: SignupPolicy = {
  version: 'practice-1',
  windowSeconds: 3600,
  limits: { address: 100, mailbox: 100, device: 100, global: 100 },
  unconfirmedSeconds: 3600,
  confirmedWithoutSchoolSeconds: 7200,
  continuationSeconds: 600,
  trialSmsAllowance: 3,
};
export const practice = { practice: true, releaseRestricted: false };
const TABLES = [
  'policies',
  'budgets',
  'reservations',
  'registrations',
  'continuations',
  'trial_decisions',
  'trial_claims',
  'sms_spends',
  'audit',
];
export async function fixture(database: SignupTestDatabase) {
  await database.exec(
    `DROP TABLE IF EXISTS ${TABLES.map((name) => `public.signup_safeguard_${name}`).join(', ')} CASCADE;
     DROP FUNCTION IF EXISTS public.signup_safeguard_immutable_record(),
       public.signup_safeguard_check_school_binding(), public.signup_safeguard_check_trial_eligibility();`,
  );
  await database.exec(schema());
  const subject = uuid();
  const tenant = uuid();
  const school = uuid();
  await database.query('INSERT INTO public.tenants (id) VALUES ($1)', [tenant]);
  await database.query(
    'INSERT INTO public.schools (id, tenant_id) VALUES ($1,$2)',
    [school, tenant],
  );
  const digest: SignupIdentityPort['digest'] = (kind, value) =>
    ceremonyDigest(`test-only-${kind}`, value);
  const mailbox = 'owner@school.example';
  const identities = {
    digest,
    device: jest.fn((handle: string) => Promise.resolve(handle)),
    verifiedOwner: jest.fn((_id: string) =>
      Promise.resolve({
        subjectId: subject,
        mailboxDigest: digest('mailbox', mailbox),
      }),
    ),
    schoolBinding: jest.fn((_id: string) =>
      Promise.resolve({
        tenantId: tenant,
        schoolId: school,
        schoolIdentity: 'registered-school-1',
      }),
    ),
  };
  const delivered: Parameters<SignupDeliveryPort['deliver']>[0][] = [];
  const delivery = {
    deliver: jest.fn((input: Parameters<SignupDeliveryPort['deliver']>[0]) => {
      delivered.push(input);
      return Promise.resolve();
    }),
  };
  const operators = { authorize: jest.fn(async () => {}) };
  const budgets = new SignupBudgetsService(database, identities, practice);
  const progress = new SignupProgressService(database, identities, practice);
  const continuation = new SignupContinuationService(
    database,
    identities,
    delivery,
    practice,
  );
  const reaper = new SignupReaperService(database, practice);
  const trials = new SignupTrialService(
    database,
    identities,
    operators,
    practice,
  );
  await budgets.publish(policy);
  const reserveInput = (
    mail = mailbox,
    purpose: 'registration' | 'continuation' = 'registration',
  ) => ({
    requestId: uuid(),
    purpose,
    policyVersion: policy.version,
    address: '192.0.2.1',
    mailbox: mail,
    deviceHandle: 'device-1',
  });
  const reserve = async (
    mail = mailbox,
    purpose: 'registration' | 'continuation' = 'registration',
  ) => {
    const input = reserveInput(mail, purpose);
    expect(await budgets.reserve(input)).toEqual({ admitted: true });
    return input.requestId;
  };
  const register = async (mail = mailbox) =>
    progress.register({
      id: uuid(),
      mailbox: mail,
      reservationId: await reserve(mail),
    });
  const issue = async (mail = mailbox) =>
    continuation.issue({
      mailbox: mail,
      reservationId: await reserve(mail, 'continuation'),
    });
  const ready = async () => {
    const row = await register();
    await progress.confirm(row.id);
    await progress.attachSchool(row.id);
    return row.id;
  };
  const claim = (registrationId: string, id = uuid(), decisionId?: string) =>
    database.transaction((sql) =>
      trials.claimInTransaction(sql, { id, registrationId, decisionId }),
    );
  return {
    budgets,
    progress,
    continuation,
    reaper,
    trials,
    identities,
    delivery,
    operators,
    delivered,
    mailbox,
    subject,
    tenant,
    school,
    reserve,
    reserveInput,
    register,
    issue,
    ready,
    claim,
  };
}
