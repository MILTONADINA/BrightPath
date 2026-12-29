import {
  ACTOR,
  command,
  harness,
  KINDS,
} from './admissions-policy-publication.spec-helper';
import {
  validProvenance,
  sameProvenance,
  provenanceData,
} from './admissions-publication-provenance.helper';
import { ADMISSIONS_PUBLICATION_OPERATIONS } from '../common/capabilities/admissions.capabilities';
import { PUBLICATION_CAPABILITIES } from './admissions-policy-publication-input.helper';

it('declares four explicit school metadata projections without granting authority', () => {
  expect(Object.keys(ADMISSIONS_PUBLICATION_OPERATIONS)).toEqual(
    Object.values(PUBLICATION_CAPABILITIES),
  );
  for (const metadata of Object.values(ADMISSIONS_PUBLICATION_OPERATIONS)) {
    expect(metadata).toEqual({
      operationId: metadata.operationId,
      scope: 'SCHOOL',
      relationship: 'NONE',
      purpose: 'NONE',
      time: 'GRANT_WINDOW',
      mfa: 'REQUIRED',
      duty: 'NONE',
      delegable: false,
      paths: ['request', 'replay'],
    });
  }
});

describe.each(KINDS)('%s structured provenance', (kind) => {
  it('persists reason, approval window and recorded evidence in the version and atomic audit', async () => {
    const { service, audit } = await harness();
    const dto = { ...command(kind), effective_to: '2027-01-01T00:00:00.000Z' };
    const row = await service.publish(ACTOR, dto);
    expect(row).toMatchObject(provenanceData(dto));
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining(provenanceData(dto)),
      }),
      expect.anything(),
    );
    expect(await service.publish(ACTOR, dto)).toEqual(row);
    for (const delta of [
      { reason: 'Changed reason' },
      { effective_from: '2026-12-21T00:00:00.000Z' },
      { effective_to: null },
      {
        evidence_provenance: [
          { ...dto.evidence_provenance[0], source_ref: 'another-source' },
        ],
      },
    ]) {
      await expect(
        service.publish(ACTOR, { ...dto, ...delta }),
      ).rejects.toThrow('different content');
    }
  });
  it('refuses incomplete provenance before opening a transaction', async () => {
    const { service, tx } = await harness();
    const dto = command(kind);
    for (const delta of [
      { reason: '' },
      { reason: 'x'.repeat(2001) },
      { effective_from: 'invalid' },
      { effective_from: '2026-02-30T00:00:00.000Z' },
      { effective_to: 'invalid' },
      { effective_to: dto.effective_from },
      { evidence_provenance: [] },
      {
        evidence_provenance: Array.from(
          { length: 101 },
          () => dto.evidence_provenance[0],
        ),
      },
      {
        evidence_provenance: [{ ...dto.evidence_provenance[0], reference: '' }],
      },
      {
        evidence_provenance: [
          { ...dto.evidence_provenance[0], source_ref: '' },
        ],
      },
      {
        evidence_provenance: [
          { ...dto.evidence_provenance[0], recorded_by: 'invalid' },
        ],
      },
      {
        evidence_provenance: [
          { ...dto.evidence_provenance[0], recorded_at: 'invalid' },
        ],
      },
    ]) {
      await expect(
        service.publish(ACTOR, { ...dto, ...delta }),
      ).rejects.toThrow('complete signed publication');
    }
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });
});

describe.each(KINDS)('%s typed evidence columns (FR-022)', (kind) => {
  it('keeps the evidence in typed columns, in the signed order, and no JSON document', async () => {
    const { service } = await harness();
    const base = command(kind);
    const [first] = base.evidence_provenance;
    const second = {
      reference: 'approval-2',
      source_ref: 'school-record-2',
      recorded_by: 'ABCDEF00-0000-4000-8000-000000000001',
      recorded_at: '2026-12-20T00:00:00.000Z',
    };
    const dto = { ...base, evidence_provenance: [first, second] };
    const row = await service.publish(ACTOR, dto);
    expect(row).toMatchObject({
      evidence_references: ['approval-1', 'approval-2'],
      evidence_source_refs: ['school-record-1', 'school-record-2'],
      evidence_recorded_by: [
        first.recorded_by,
        second.recorded_by.toLowerCase(),
      ],
      evidence_recorded_at: [
        new Date(first.recorded_at),
        new Date(second.recorded_at),
      ],
    });
    expect(row).not.toHaveProperty('evidence_provenance');
    expect(await service.publish(ACTOR, dto)).toEqual(row);
    for (const evidence_provenance of [[second, first], [first]])
      await expect(
        service.publish(ACTOR, { ...dto, evidence_provenance }),
      ).rejects.toThrow('different content');
  });
});

it('compares JSONB by fields, not object key order, without equating unknown history to clear evidence', () => {
  const dto = command('EXPIRY');
  const data = provenanceData(dto);
  const e = dto.evidence_provenance[0];
  const row = {
    ...data,
    evidence_provenance: [
      {
        recorded_at: e.recorded_at,
        recorded_by: e.recorded_by,
        source_ref: e.source_ref,
        reference: e.reference,
      },
    ],
  };
  expect(sameProvenance(row, dto)).toBe(true);
  expect(sameProvenance({ ...data, evidence_provenance: null }, dto)).toBe(
    false,
  );
  expect(sameProvenance({ ...data, evidence_provenance: [] }, dto)).toBe(false);
  expect(sameProvenance({ ...data, evidence_provenance: [null] }, dto)).toBe(
    false,
  );
  expect(sameProvenance({ ...data, evidence_provenance: [[]] }, dto)).toBe(
    false,
  );
  expect(
    sameProvenance(
      { ...data, evidence_provenance: [{ ...e, extra: 'not-signed' }] },
      dto,
    ),
  ).toBe(false);
  expect(sameProvenance({ ...data, effective_from: null }, dto)).toBe(false);
  expect(
    validProvenance({ ...dto, evidence_provenance: JSON.parse('[null]') }),
  ).toBe(false);
  expect(
    validProvenance({ ...dto, evidence_provenance: JSON.parse('[1]') }),
  ).toBe(false);
});
