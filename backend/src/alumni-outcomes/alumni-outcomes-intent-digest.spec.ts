import { requestDigest } from './alumni-outcomes-intent.helper';
import { receiptDigest } from './governed-evidence/evidence-guard';
import { metric } from './governed-evidence/evidence-fixtures.spec';

const first = new Date('2026-12-01T00:00:00Z');
const second = new Date('2026-12-02T00:00:00Z');

/**
 * One payload shaped as each stored-digest call site builds it. None carries a
 * Date, so the date fix must leave every one of these values unchanged: a
 * stored intent keeps matching its own replay.
 */
const STORED_SHAPES = {
  definition: { name: 'Employment', min_cohort: 10, window: '12 months' },
  wire: { country_code: 'GB', currency: 'GBP', amount_minor: '1000' },
  chapter: { name: 'Nairobi', region_code: 'KE-30', international: false },
  cohort: { period_start: '2026-01-01', period_end: '2026-12-31' },
  regulator: { regulator: 'TVETA', dataset_fields: ['cohort_year'] },
  correction: { submissionId: 's-1', receipt_ref: 'R-1' },
  geographyFilter: { filter_key: '' },
  employmentFilter: { industry: true },
};

describe('request digest and dates', () => {
  it('AC2 two requests that differ only in a date have different digests', () => {
    expect(requestDigest({ id: 'x', at: first })).not.toBe(
      requestDigest({ id: 'x', at: second }),
    );
    expect(requestDigest([first])).not.toBe(requestDigest([second]));
  });

  it('AC2 report reads of different snapshots do not share one digest', () => {
    expect(requestDigest({ level: 'COUNTRY', as_of: first })).not.toBe(
      requestDigest({ level: 'COUNTRY', as_of: second }),
    );
  });

  it('AC2 a date is digested as its JSON form, and an invalid date does not throw', () => {
    expect(requestDigest({ at: first })).toBe(
      requestDigest({ at: first.toISOString() }),
    );
    expect(requestDigest({ at: new Date(NaN) })).toBe(
      requestDigest({ at: null }),
    );
    expect(requestDigest(metric())).toBe(receiptDigest(metric()));
  });

  it('AC2 the digest of every date-free stored shape is unchanged', () => {
    const digests = Object.fromEntries(
      Object.entries(STORED_SHAPES).map(([site, payload]) => [
        site,
        requestDigest(payload),
      ]),
    );
    // Recorded from the helper as it was before dates were serialised.
    expect({ ...digests, receipt: receiptDigest(metric()) }).toEqual({
      chapter:
        '7c043a2fe3d3d640cd151b259e33c33e658734a6b7ed9ed7d9c78393805a51e5',
      cohort:
        '0c486cea57cfd2f4b79c18c50f635dcefba48080dc813bd699e022b3f4a0b11a',
      correction:
        '254a2ba31816efc93f0a7f219bc635bc801ddaae53c94f29731e992804553dfd',
      definition:
        '122bd96b01367d546c4127e4cefadc15a46f99a14c3191359f337ff78b28a6c2',
      employmentFilter:
        '635cd91cd6cf7eefdce2cbc333aadc6ab778be68d6d3076d5ec94d807ab49b01',
      geographyFilter:
        '817d08c8d279f94c0c2bd747f3cdb5fddea8b1479f938c5c5516715898965223',
      receipt:
        '548cff04e3786d6df165be8f80e130eceafcf0bf062a3862cfdf0614260a33d9',
      regulator:
        'ac9c6c301d5243d38c60b93c4ba27c2da3ee0e296a2ff59371b0f7a79b8292c4',
      wire: '32a5f7c545a46c71ad3fbaa855972f46e44a86f2066ea199105106e4c0d99204',
    });
  });
});
