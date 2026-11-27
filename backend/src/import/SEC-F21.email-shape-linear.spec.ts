/**
 * SEC-F21 (CWE-1333): the bulk-import row email check
 * /^[^\s@]+@[^\s@]+\.[^\s@]+$/ backtracks quadratically on `a@` + dots + `@`
 * because its domain class also matches `.` (about 1.2 s for 50,000 dots,
 * from POST /import/bulk/validate and /import/bulk/jobs). The same shape sat in
 * the onboarding OTP identifier, the public admissions lead intake and the
 * country-profile journey/evidence scanners. Each now takes the first dot
 * after the domain's first character as the only split, which accepts the
 * same strings in linear time; the old patterns are the oracle below.
 */
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  BULK_IMPORT_EMAIL,
  validateAndPrepareBulkImport,
} from './bulk-import-validation.helper';
import {
  EMAIL_OR_PHONE,
  OnboardingSendOtpDto,
} from '../onboarding/dto/send-otp.dto';
import { normalizeLeadContact } from '../admissions/admissions-lead-intake-helper';
import { EMAIL_PATTERN as JOURNEY_EMAIL } from '../common/country-profiles/journey-study.validator';
import { EMAIL_SHAPE as EVIDENCE_EMAIL } from '../common/country-profiles/evidence-records.cli';
import {
  LINEAR_BUDGET_MS,
  elapsedMs,
  mismatches,
  randomCorpus,
} from '../common/redos-test-kit.spec-helper';

const OLD_ANCHORED = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OLD_UNANCHORED = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const OLD_OTP = /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9]{7,15})$/;
const OLD_LEAD = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/;

const DOTTED = `a@${'.'.repeat(50_000)}@`;
const corpus = randomCorpus(
  ['a', 'b', '.', '@', ' ', '\t', '+', '1', '-'],
  80_000,
  12,
);
corpus.push(
  'a@b.c',
  'a@.b.c',
  'a@b.',
  'a@.b',
  'a@..',
  'a@b..c',
  '@b.c',
  'a@b@c.d',
  'a@bc',
  '.@b.c',
);

describe('SEC-F21 email-shape checks run in linear time', () => {
  it('SEC-F21 bulk import rejects a 50,000-dot email within budget', () => {
    let errors: string[] = [];
    const ms = elapsedMs(() => {
      const { result } = validateAndPrepareBulkImport(
        {
          entityType: 'students',
          organizationId: '11111111-1111-4111-8111-111111111111',
          rows: [
            {
              full_name: 'Amina Yusuf',
              admission_number: 'STU-1',
              date_of_birth: '2012-03-04',
              gender: 'female',
              email: DOTTED,
            },
          ],
        },
        '2026-09-04',
      );
      errors = result.errors.map((e) => `${e.field}:${e.message}`);
    });
    expect(errors).toContain('email:Invalid email format');
    expect(ms).toBeLessThan(LINEAR_BUDGET_MS);
  });

  it('SEC-F21 sibling onboarding OTP identifier (DTO) rejects it within budget', () => {
    const dto = plainToInstance(OnboardingSendOtpDto, { identifier: DOTTED });
    let failed: string[] = [];
    const ms = elapsedMs(() => {
      failed = validateSync(dto).flatMap((e) =>
        Object.keys(e.constraints ?? {}),
      );
    });
    expect(failed).toEqual(expect.arrayContaining(['maxLength', 'matches']));
    expect(ms).toBeLessThan(LINEAR_BUDGET_MS);
  });

  it('SEC-F21 siblings: admissions lead intake and country-profile scanners within budget', () => {
    expect(elapsedMs(() => normalizeLeadContact('EMAIL', DOTTED))).toBeLessThan(
      LINEAR_BUDGET_MS,
    );
    const run = 'a'.repeat(50_000);
    expect(elapsedMs(() => JOURNEY_EMAIL.test(run))).toBeLessThan(
      LINEAR_BUDGET_MS,
    );
    expect(elapsedMs(() => EVIDENCE_EMAIL.test(run))).toBeLessThan(
      LINEAR_BUDGET_MS,
    );
  });

  it.each([
    ['bulk import', BULK_IMPORT_EMAIL, OLD_ANCHORED],
    ['onboarding OTP identifier', EMAIL_OR_PHONE, OLD_OTP],
    ['journey-study scanner', JOURNEY_EMAIL, OLD_UNANCHORED],
    ['evidence-records scanner', EVIDENCE_EMAIL, OLD_UNANCHORED],
  ])(
    'SEC-F21 %s accepts exactly what the old pattern accepted',
    (_n, linear, old) => {
      const extra = [
        '+254700000000',
        '0700000000',
        '123456',
        '1234567890123456',
      ];
      expect(
        mismatches(
          [...corpus, ...extra],
          (v) => linear.test(v),
          (v) => old.test(v),
        ),
      ).toEqual([]);
    },
  );

  it('SEC-F21 admissions lead intake accepts exactly what the old pattern accepted', () => {
    const lead = corpus.map((v) => v.toLowerCase());
    lead.push(`${'a'.repeat(64)}@b.c`, `${'a'.repeat(65)}@b.c`);
    expect(
      mismatches(
        lead,
        (v) => normalizeLeadContact('EMAIL', v) !== null,
        // The corpus holds no markup, and its only control character (tab)
        // is whitespace the pattern refuses anyway, so the markup gate is moot.
        (v) => OLD_LEAD.test(v.trim().toLowerCase()),
      ),
    ).toEqual([]);
  });
});
