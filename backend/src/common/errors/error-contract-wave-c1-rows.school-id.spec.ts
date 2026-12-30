/**
 * BP-ERROR-CONTRACT-001 FR-003 with feature 30 FR-027: only the four
 * invite-an-approver refusals carry a school id in their details, and only
 * under the key their screen reads. Every other answer drops or redacts it.
 *
 * The unregistered pass-through (error-envelope.helper.ts) hands details on
 * unchanged, so the only protection there is that no other emitter puts a school
 * id into details: INV-STRUCT-015 (a Semgrep rule) holds that.
 */
import { BadRequestException } from '@nestjs/common';
import { filterException } from '../filters/error-envelope.fixture';
import { redactDetails } from './error-contract.redaction';
import {
  ERROR_REGISTRY,
  LEGACY_CODE_ALIASES,
  registryEntryFor,
  type ErrorRegistryEntry,
} from './error-contract.registry';

const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SCHOOL_KEYS = ['school_id', 'organizationId'] as const;
const INVITE_PROMPT: Readonly<Record<string, string>> = {
  'ALUMNI.POLICY.NAMED_APPROVER_REQUIRED': 'organizationId',
  'ALUMNI.POLICY.SELF_APPROVAL': 'organizationId',
  'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED': 'school_id',
  'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED': 'school_id',
};
const allowedFor = (code: string): string[] =>
  INVITE_PROMPT[code] ? [INVITE_PROMPT[code]] : [];

class ProvenRefusal extends BadRequestException {
  readonly provenNoEffect = true as const;
}

/** The school keys whose value reached the wire unredacted. */
const carried = (details: unknown): string[] =>
  SCHOOL_KEYS.filter((key) =>
    JSON.stringify(details ?? {}).includes(`"${key}":"${SCHOOL}"`),
  );

describe('AC1 a school id travels only on the invite-and-name codes', () => {
  const rows = ERROR_REGISTRY.map((entry): [string, ErrorRegistryEntry] => [
    entry.code,
    entry,
  ]);

  it.each(rows)(
    'AC1 %s cannot carry it even when its row allowlists the keys',
    (code, entry) => {
      const widened = {
        ...entry,
        details: [...entry.details, ...SCHOOL_KEYS],
      };
      const out = redactDetails(
        { school_id: SCHOOL, organizationId: SCHOOL },
        widened,
      );
      expect(carried(out)).toEqual(allowedFor(code));
    },
  );

  const emitted = [
    ...ERROR_REGISTRY.map((entry) => entry.code),
    ...Object.keys(LEGACY_CODE_ALIASES),
  ];

  it.each(emitted)('AC1 the filter answer for %s', (code) => {
    const answer = filterException(
      new ProvenRefusal({
        code,
        message: 'This operation is not available',
        details: { school_id: SCHOOL, organizationId: SCHOOL },
      }),
    );
    const bound = registryEntryFor(code)?.code ?? '';
    expect(carried(answer.body.error.details)).toEqual(allowedFor(bound));
  });

  it.each(Object.entries(INVITE_PROMPT))(
    'AC1 %s passes %s only as a school id, never another shape',
    (code, key) => {
      const entry = registryEntryFor(code);
      for (const value of [{ id: SCHOOL }, `school ${SCHOOL}`, [SCHOOL]]) {
        const out = redactDetails({ [key]: value }, entry);
        expect(JSON.stringify(out ?? {})).not.toContain(SCHOOL);
      }
    },
  );
});
