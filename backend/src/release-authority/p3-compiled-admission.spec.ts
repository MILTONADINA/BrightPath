import { HttpException } from '@nestjs/common';
import { p3AdmissionFixture, P3_NEW_IDS } from './p3-admission.spec-helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { systemEmailEndpoint, verifiedPracticeMailRuntime } from '../communication/email/system-email/system-email-transport-configuration.helper';
import { resendTransportConfig } from '../communication/email/email-resend-transport.helper';
import { practiceStackFindings } from './practice-release-stack.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { TENANT_B, SCHOOL_A2 } from '../auth/role-grants/role-grants.spec-helper';

const disabled = { code: 'RELEASE.OPERATION.DISABLED' };
describe('P3 compiled production identities behind TEST-ONLY signed profiles', () => {
  const saved = process.env.ENCRYPTION_KEY;
  beforeEach(() => { process.env.ENCRYPTION_KEY = 'test-only-p3-admission'; resetPurposeKeysForTest(); });
  afterEach(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY; else process.env.ENCRYPTION_KEY = saved;
    resetPurposeKeysForTest();
  });

  it.each(P3_NEW_IDS)('%s: a legitimate compiled path is admitted; caller tenant/school/role never selects authority', async (id) => {
    const w = await p3AdmissionFixture();
    await expect(w.invoke(id)).resolves.toBe('ADMIT');
    await expect(w.invoke(id, { tenant_id: TENANT_B, school_id: SCHOOL_A2, role: 'platform_operator' })).resolves.toBe('ADMIT');
  });

  it.each(P3_NEW_IDS)('%s: absent id is 404 disabled, separately for each operation', async (id) => {
    const w = await p3AdmissionFixture(); w.omit(id);
    await expect(w.invoke(id)).rejects.toMatchObject(disabled);
  });

  it.each(P3_NEW_IDS)('%s: non-trusted signature refuses the next invocation', async (id) => {
    const w = await p3AdmissionFixture(); w.corrupt();
    await expect(w.invoke(id)).rejects.toBeInstanceOf(HttpException);
  });

  it.each(P3_NEW_IDS)('%s: a non-ENABLED publication/profile never admits', async (id) => {
    const w = await p3AdmissionFixture(); w.rows.forEach((r) => { r.state = 'DISABLED'; });
    await expect(w.invoke(id)).rejects.toBeInstanceOf(HttpException);
  });

  it('setup requires the deployment PUBLICATION baseline, never the school manifest', async () => {
    const w = await p3AdmissionFixture(); w.state.manifests = w.rows.filter((r) => r.scope_kind === 'SCHOOL');
    await expect(w.invoke('auth.bff.setup_complete')).rejects.toMatchObject(disabled);
  });

  it('setup child absent transport dependency refuses before source/custody', async () => {
    const w = await p3AdmissionFixture(); w.omit('communication.system_email.resend');
    await expect(w.admission.assertPurpose({ kind: 'system', purpose: 'ACCOUNT_SETUP_LINK', issuanceId: w.source.id })).rejects.toMatchObject(disabled);
  });

  it.each(['communication.system_email.account_setup', 'communication.system_email.resend'])(
    '%s: current inviter revocation refuses without cached authority', async (id) => {
      const w = await p3AdmissionFixture();
      await expect(w.invoke(id)).resolves.toBe('ADMIT');
      w.store.access_grants.rows.forEach((g) => { g.status = 'REVOKED'; });
      await expect(w.invoke(id)).rejects.toBeInstanceOf(HttpException);
    },
  );

  it.each(['communication.system_email.account_setup', 'communication.system_email.resend'])(
    '%s: a persisted foreign tenant/sibling school cannot borrow inviter authority', async (id) => {
      const w = await p3AdmissionFixture(); w.source.tenant_id = TENANT_B; w.source.organization_id = SCHOOL_A2;
      await expect(w.invoke(id)).rejects.toBeInstanceOf(HttpException);
    },
  );

  it('transport requires an exact durable reserved effect; a source id alone is not one', async () => {
    const w = await p3AdmissionFixture(); w.store.system_email_effects.rows.splice(0);
    await expect(w.invoke('communication.system_email.resend')).rejects.toBeInstanceOf(HttpException);
  });

  it('changed unsigned endpoint/credential configuration or budget refuses a signed child', async () => {
    const w = await p3AdmissionFixture(); w.env.SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK = '6';
    await expect(w.invoke('communication.system_email.account_setup')).rejects.toMatchObject(disabled);
  });

  it('production refuses the practice sink even when the transport operation is admitted', () => {
    const env = { NODE_ENV: 'production', EMAIL_TRANSPORT: 'resend', RESEND_API_KEY: 'test-only',
      SYSTEM_EMAIL_TRANSPORT_ENDPOINT: 'http://127.0.0.1:28025/emails' };
    expect(resendTransportConfig(env, true)).toBeNull();
    expect(systemEmailEndpoint(env, false)).toBeNull();
  });

  it('reverse confusion: a practice root cannot authorize production mail boot', async () => {
    const w = await p3AdmissionFixture();
    const verdict = verifyInstalledBootPolicy(w.boot.policy_bytes, w.boot.anchor_digest, w.boot.observation);
    expect(verdict.ok).toBe(true);
    if (!verdict.ok) throw new Error('invalid practice fixture');
    expect(practiceStackFindings(verdict.policy, w.boot.target, { NODE_ENV: 'production' })).toContain('PRACTICE_STACK_NOT_MARKED');
    expect(verifiedPracticeMailRuntime(w.boot, { NODE_ENV: 'production' })).toBe(false);
  });
});
