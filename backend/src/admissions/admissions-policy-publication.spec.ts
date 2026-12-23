import {
  ACTOR,
  command,
  GRANT,
  harness,
  KINDS,
  OTHER,
  SCHOOL,
  TENANT,
} from './admissions-policy-publication.spec-helper';
import { validatePublication } from './admissions-policy-publication-input.helper';
import { ADMISSIONS_CAPABILITIES } from '../common/capabilities/admissions.capabilities';
import { isAdmissionsRowAdmitted } from './admissions-release-profile';
import { PUBLICATION_FAMILIES } from './admissions-policy-publication-input.helper';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { AdmissionsModule } from './admissions.module';
import { AdmissionsPolicyPublicationModule } from './admissions-policy-publication.module';
import { AdmissionsPolicyPublicationService } from './admissions-policy-publication.service';
import { Logger } from '@nestjs/common';

let denialLog: jest.SpyInstance;
beforeEach(() => {
  denialLog = jest.spyOn(Logger, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  denialLog.mockRestore();
});

it('registers only an internal publisher provider, not a publishing route', () => {
  const read = (key: string, target: object): unknown =>
    Reflect.getMetadata(key, target);
  expect(
    read(MODULE_METADATA.PROVIDERS, AdmissionsPolicyPublicationModule),
  ).toContain(AdmissionsPolicyPublicationService);
  expect(
    read(MODULE_METADATA.CONTROLLERS, AdmissionsPolicyPublicationModule),
  ).toBeUndefined();
  expect(read(MODULE_METADATA.PROVIDERS, AdmissionsModule) ?? []).not.toContain(
    AdmissionsPolicyPublicationService,
  );
});

describe.each(KINDS)('%s governed publication', (kind) => {
  it('publishes an immutable version and its fact in one transaction with an explicit grant', async () => {
    const { service, tables, audit, tx } = await harness();
    const dto = command(kind);
    const first = await service.publish(ACTOR, dto);
    const frozen = structuredClone(first);
    expect(first).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      signed_by: ACTOR.userId,
      grant_id: GRANT,
      signoff_ref: dto.signoff_ref,
      intent_id: dto.intent_id,
    });
    expect(tx.access_grants.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: GRANT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        scope_kind: 'SCHOOL',
        principal_id: ACTOR.userId,
        role: null,
        status: 'ACTIVE',
        operations: {
          equals: [`school.named_approver.${PUBLICATION_FAMILIES[kind]}`],
        },
      }),
    });
    expect(tables.facts).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: SCHOOL, resourceId: first.id }),
      { tx },
    );
    const second = await service.publish(ACTOR, {
      ...dto,
      base_version: 1,
      intent_id: 'intent-publish-2',
      signoff_ref: 'school-signoff-2',
    });
    expect(second.version).toBe(2);
    expect(first).toEqual(frozen);
    expect(tables.facts).toHaveLength(2);
  });
  it('replays identical intent before stale-base evaluation, without another audit', async () => {
    const { service, audit, tables } = await harness();
    const dto = command(kind);
    const first = await service.publish(ACTOR, dto);
    await service.publish(ACTOR, {
      ...dto,
      base_version: 1,
      intent_id: 'intent-next',
    });
    expect(await service.publish(ACTOR, dto)).toEqual(first);
    expect(audit.logAwait).toHaveBeenCalledTimes(2);
    expect(tables.facts).toHaveLength(2);
  });
  it('refuses a stale base and changed intent content', async () => {
    const { service } = await harness();
    const dto = command(kind);
    await service.publish(ACTOR, dto);
    await expect(
      service.publish(ACTOR, { ...dto, intent_id: 'intent-stale' }),
    ).rejects.toThrow('base version is stale');
    await expect(
      service.publish(ACTOR, { ...dto, signoff_ref: 'different-signoff' }),
    ).rejects.toThrow('different content');
    await expect(
      service.publish({ ...ACTOR, userId: 'other-signer' }, dto),
    ).rejects.toThrow('Publication not found');
    const changed =
      dto.kind === 'CAPACITY'
        ? { ...dto, capacity: 2 }
        : { ...dto, deadline_policy_ref: 'other-deadline' };
    await expect(service.publish(ACTOR, changed)).rejects.toThrow(
      'different content',
    );
  });
  it.each([
    'grant',
    'self',
    'school',
    'revoked',
    'issued',
    'role',
    'mfa',
    'purpose',
  ] as const)('refuses invalid authority: %s', async (control) => {
    const { service, controls, tables, audit } = await harness();
    controls[control] = !controls[control];
    await expect(service.publish(ACTOR, command(kind))).rejects.toThrow(
      'Publication not found',
    );
    expect(tables.facts).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();
    expect(denialLog).toHaveBeenCalledWith(
      'Publication authorization denied.',
      'AdmissionsPolicyPublication',
    );
  });
  it('refuses another school or tenant, including a replay', async () => {
    const { service } = await harness();
    const dto = command(kind);
    await service.publish(ACTOR, dto);
    await expect(
      service.publish(ACTOR, { ...dto, organization_id: OTHER }),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
    await expect(
      service.publish({ ...ACTOR, tenantId: OTHER }, dto),
    ).rejects.toThrow('Publication not found');
  });
  it.each(['auditFails', 'outboxFails'] as const)(
    'rolls the publication back when %s',
    async (control) => {
      const { service, controls, tables } = await harness();
      controls[control] = true;
      await expect(service.publish(ACTOR, command(kind))).rejects.toThrow(
        'unavailable',
      );
      expect(Object.values(tables).flat()).toHaveLength(0);
      controls[control] = false;
      expect((await service.publish(ACTOR, command(kind))).version).toBe(1);
    },
  );
  it('requires complete signed input', () => {
    expect(() =>
      validatePublication({ ...command(kind), signoff_ref: ' ' }),
    ).toThrow('complete signed publication');
    expect(() =>
      validatePublication({ ...command(kind), base_version: -1 }),
    ).toThrow('complete signed publication');
  });
});

it('refuses a capacity below either active count or highest held slot without cancellations', async () => {
  const { service, controls, tables } = await harness();
  const dto = command('CAPACITY');
  controls.heldCount = 4;
  await expect(service.publish(ACTOR, dto)).rejects.toThrow(
    'below active reservations',
  );
  controls.heldCount = 1;
  controls.highestSlot = 5;
  await expect(service.publish(ACTOR, dto)).rejects.toThrow(
    'below active reservations',
  );
  expect(tables.capacity).toHaveLength(0);
  controls.highestSlot = 3;
  expect((await service.publish(ACTOR, dto)).version).toBe(1);
});
it('honours a bound MFA proof but never derives authority from a role', async () => {
  const { service, controls } = await harness();
  controls.mfa = true;
  expect(
    (await service.publish({ ...ACTOR, mfaVerified: true }, command('EXPIRY')))
      .version,
  ).toBe(1);
});
it('keeps four distinct capabilities and no release admission', () => {
  for (const cap of [
    'admissions.evidence_criteria_publish',
    'admissions.offer_terms_publish',
    'admissions.expiry_policy_publish',
    'admissions.capacity_publish',
  ]) {
    expect(ADMISSIONS_CAPABILITIES).toContain(cap);
    expect(isAdmissionsRowAdmitted(cap)).toBe(false);
  }
});
it('validates kind-specific bounds and exact replay content', async () => {
  const evidence = command('EVIDENCE_CRITERIA');
  const offer = command('OFFER_TERMS');
  const capacity = command('CAPACITY');
  if (
    evidence.kind !== 'EVIDENCE_CRITERIA' ||
    offer.kind !== 'OFFER_TERMS' ||
    capacity.kind !== 'CAPACITY'
  )
    throw new Error('fixture kind mismatch');
  expect(() =>
    validatePublication({
      ...evidence,
      allowed_evidence_purposes: ['same', 'same'],
    }),
  ).toThrow();
  expect(() =>
    validatePublication({ ...evidence, allowed_evidence_purposes: [] }),
  ).toThrow();
  expect(() => validatePublication({ ...offer, terms_version: '' })).toThrow();
  expect(() =>
    validatePublication({ ...capacity, capacity: 100001 }),
  ).toThrow();
  const { service } = await harness();
  await service.publish(ACTOR, evidence);
  await expect(
    service.publish(ACTOR, {
      ...evidence,
      allowed_evidence_purposes: ['different'],
    }),
  ).rejects.toThrow('different content');
  await expect(service.publish(ACTOR, offer)).rejects.toThrow(
    'different content',
  );
  const other = await harness();
  await other.service.publish(ACTOR, offer);
  await expect(
    other.service.publish(ACTOR, { ...offer, terms_version: 'terms-2' }),
  ).rejects.toThrow('different content');
});
