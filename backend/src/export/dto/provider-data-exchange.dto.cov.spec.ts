import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ProviderDataExchangeCorrectionDto,
  ProviderDataExchangeCreateExportSnapshotDto,
  ProviderDataExchangeRecordReceiptDto,
  ProviderDataExchangeRegisterRecipientDto,
  ProviderDataExchangeSubmitDto,
} from './provider-data-exchange.dto';

const U = '00000000-0000-4000-8000-0000000000a1';
async function bad(cls: any, plain: object): Promise<string[]> {
  const errs = await validate(plainToInstance(cls, plain), { whitelist: true });
  return errs.map((e) => e.property);
}
const ok = async (cls: any, plain: object) =>
  expect(await bad(cls, plain)).toEqual([]);

describe('ProviderDataExchangeRegisterRecipientDto', () => {
  const good = {
    intent_id: U,
    display_name: 'Ministry',
    channel: 'email',
    address: 'a@b.org',
    purposes: ['audit'],
  };
  it('accepts a valid body', () =>
    ok(ProviderDataExchangeRegisterRecipientDto, good));
  it.each([
    ['intent_id', { intent_id: 'nope' }],
    ['display_name', { display_name: '   ' }],
    ['display_name', { display_name: '' }],
    ['channel', { channel: 'fax' }],
    ['address', { address: 'ab' }],
    ['purposes', { purposes: [] }],
    ['purposes', { purposes: ['Bad Slug'] }],
    ['purposes', { purposes: ['a1', 'a1'] }],
    ['purposes', { purposes: Array.from({ length: 21 }, (_, i) => `p${i}`) }],
  ])('rejects invalid %s', async (prop, patch) => {
    expect(
      await bad(ProviderDataExchangeRegisterRecipientDto, {
        ...good,
        ...patch,
      }),
    ).toContain(prop);
  });
});

describe('ProviderDataExchangeSubmitDto', () => {
  const rec = { internal_id: U, record_date: '2026-03-14', values: { a: 1 } };
  const good = {
    intent_id: U,
    connection: 'reg-1',
    schema_version: 'v1',
    purpose: 'audit',
    records: [rec],
  };
  it('accepts a valid body with optional correction link', async () => {
    await ok(ProviderDataExchangeSubmitDto, good);
    await ok(ProviderDataExchangeSubmitDto, {
      ...good,
      corrects_submission_id: U,
    });
  });
  it.each([
    ['connection', { connection: 'Bad Conn' }],
    ['schema_version', { schema_version: '' }],
    ['purpose', { purpose: '1x' }],
    ['corrects_submission_id', { corrects_submission_id: 'x' }],
    ['records', { records: [] }],
    ['records', { records: Array.from({ length: 101 }, () => rec) }],
    ['records', { records: [{ ...rec, record_date: '2026-13-40' }] }],
    ['records', { records: [{ ...rec, internal_id: 'x' }] }],
    ['records', { records: [{ ...rec, values: 'str' }] }],
  ])('rejects invalid %s', async (prop, patch) => {
    expect(
      await bad(ProviderDataExchangeSubmitDto, { ...good, ...patch }),
    ).toContain(prop);
  });
});

describe('ProviderDataExchangeRecordReceiptDto / CorrectionDto', () => {
  const good = {
    intent_id: U,
    kind: 'accepted',
    corrections: [{ field: 'f', reason: 'r' }],
    received_at: '2026-03-14T10:00:00Z',
  };
  it('accepts valid bodies', async () => {
    await ok(ProviderDataExchangeRecordReceiptDto, good);
    await ok(ProviderDataExchangeRecordReceiptDto, {
      ...good,
      external_reference: 'ref',
      corrections: [],
    });
    await ok(ProviderDataExchangeCorrectionDto, {
      field: 'f',
      reason: 'r',
      schema_version: 'v2',
    });
  });
  it.each([
    ['kind', { kind: 'maybe' }],
    ['external_reference', { external_reference: 'x'.repeat(129) }],
    ['corrections', { corrections: [{ field: '', reason: 'r' }] }],
    [
      'corrections',
      {
        corrections: Array.from({ length: 101 }, () => ({
          field: 'f',
          reason: 'r',
        })),
      },
    ],
    ['received_at', { received_at: 'yesterday' }],
  ])('rejects invalid %s', async (prop, patch) => {
    expect(
      await bad(ProviderDataExchangeRecordReceiptDto, { ...good, ...patch }),
    ).toContain(prop);
  });
  it('rejects an over-long correction schema_version', async () => {
    expect(
      await bad(ProviderDataExchangeCorrectionDto, {
        field: 'f',
        reason: 'r',
        schema_version: 'v'.repeat(65),
      }),
    ).toContain('schema_version');
  });
});

describe('ProviderDataExchangeCreateExportSnapshotDto', () => {
  const good = {
    intent_id: U,
    dataset: 'students',
    purpose: 'audit',
    recipient_id: U,
    acknowledge_irreversible: true,
  };
  it('accepts a valid body', () =>
    ok(ProviderDataExchangeCreateExportSnapshotDto, good));
  it.each([
    ['dataset', { dataset: 'fees' }],
    ['purpose', { purpose: 'Bad' }],
    ['recipient_id', { recipient_id: 'x' }],
  ])('rejects invalid %s', async (prop, patch) => {
    expect(
      await bad(ProviderDataExchangeCreateExportSnapshotDto, {
        ...good,
        ...patch,
      }),
    ).toContain(prop);
  });
});
