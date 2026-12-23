/**
 * Feature 55 GR-01: the schema-version cases of the two `content` columns.
 * Version 1 is the only version: each family's record of that shape is read,
 * and a record missing a field or holding the wrong kind of value is refused,
 * never half-read.
 */
import { isExamResultContent } from '../../analytics/governed-kcse-rows.helper';
import { isEvidenceHoldContent } from '../../files/usage/governed-evidence-hold-apply.helper';
import { isCallbackAccountContent } from '../../integrations/governed-callback-routes.helper';
import { storedContent } from './governed.content';

const families = [
  {
    family: 'evidence hold',
    is: isEvidenceHoldContent,
    v1: {
      action: 'PLACE',
      targetType: 'file_object',
      targetId: 't',
      holdRef: 'ref',
      purpose: 'purpose',
      legalHold: false,
      expiresAt: null,
    },
  },
  {
    family: 'national exam result',
    is: isExamResultContent,
    v1: {
      action: 'RECORD',
      studentId: 's',
      subjectId: 'u',
      year: 2026,
      meanScore: null,
      grade: 'A',
      points: null,
      stream: null,
    },
  },
  {
    family: 'callback account',
    is: isCallbackAccountContent,
    v1: {
      providerOperation: 'payment.fixture',
      environment: 'sandbox',
      providerAccountRef: 'acct',
      tenantId: 't',
      organizationId: null,
      keyRefs: ['k'],
      enabled: true,
    },
  },
];

describe.each(families)('$family content, version 1', ({ is, v1 }) => {
  const read = (content: unknown) =>
    storedContent(content, is as (value: unknown) => value is object);

  it('reads a complete version-1 record', () => {
    expect(read(v1)).toEqual(v1);
  });

  it.each(Object.keys(v1))('refuses a record without %s', (key) => {
    const { [key as keyof typeof v1]: _dropped, ...rest } = v1;
    expect(() => read(rest)).toThrow('GOVERNED_CONTENT_INVALID');
  });

  it('refuses a value that is not a record', () => {
    for (const content of [null, [], 'text', 1])
      expect(() => read(content)).toThrow('GOVERNED_CONTENT_INVALID');
  });
});
