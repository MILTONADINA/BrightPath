import { UnprocessableEntityException } from '@nestjs/common';
import type { DraftOption } from './options.dto';
export type Rules = Pick<
  DraftOption,
  'minimum' | 'maximum' | 'subjects' | 'exclusions' | 'prerequisites'
>;
export function check(ok: unknown, rule: string): asserts ok {
  if (!ok) throw new UnprocessableEntityException(rule);
}
export function validateChoice(
  group: Rules,
  codes: string[],
  active: string[],
) {
  check(codes.length >= group.minimum, 'MINIMUM');
  check(codes.length <= group.maximum, 'MAXIMUM');
  check(
    codes.every((c) => group.subjects.includes(c)),
    'MEMBERSHIP',
  );
  for (const { subject, other } of group.exclusions)
    check(
      !codes.includes(subject) || !codes.includes(other),
      `EXCLUSION: ${subject} / ${other}`,
    );
  for (const { subject, other } of group.prerequisites)
    check(
      !codes.includes(subject) || active.includes(other),
      `PREREQUISITE: ${subject} requires ${other}`,
    );
}
