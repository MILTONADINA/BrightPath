import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { EvidenceFamily, EvidenceTx } from './lms-evidence-contract';

export type RecordFamily = Exclude<EvidenceFamily, 'measurement'>;
export type RecordAction = 'set' | 'withdraw';

/** One who drafts does not publish: two capabilities per family. */
export const RECORD_DRAFT_CAPABILITY: Record<RecordFamily, string> = {
  discussion: 'lms.discussion.policy.draft',
  completion: 'lms.completion.evidence.draft',
  media: 'lms.media.representation.draft',
};

/** The typed values of a draft; a family uses only its own. */
export interface RecordContent {
  appeal_window_days: number | null;
  quarantine_hides_descendants: boolean | null;
  course_id: string | null;
  module_id: string | null;
  learner_id: string | null;
  material_id: string | null;
  profile_id: string | null;
  measurement_id: string | null;
  codec: string | null;
  container: string | null;
  alternative_material_id: string | null;
}
export const NO_CONTENT: RecordContent = {
  appeal_window_days: null,
  quarantine_hides_descendants: null,
  course_id: null,
  module_id: null,
  learner_id: null,
  material_id: null,
  profile_id: null,
  measurement_id: null,
  codec: null,
  container: null,
  alternative_material_id: null,
};

export interface RecordScope {
  tenantId: string;
  schoolId: string;
  personId: string;
}

export interface FamilyRules {
  /** The values to store for a new 'set' draft, checked against live rows. */
  content(
    tx: EvidenceTx,
    scope: RecordScope,
    input: Partial<RecordContent>,
  ): Promise<RecordContent>;
  subjectKey(content: RecordContent): string;
  /** A person who is the subject never decides their own record. */
  subjectPerson(content: RecordContent): string | null;
  currentVersion(
    tx: EvidenceTx,
    scope: RecordScope,
    content: RecordContent,
  ): Promise<number>;
  /** Append the published row of `version`; returns its id. */
  publish(
    tx: EvidenceTx,
    scope: RecordScope,
    content: RecordContent,
    action: RecordAction,
    version: number,
  ): Promise<string>;
  labels(
    tx: EvidenceTx,
    scope: RecordScope,
    rows: readonly RecordContent[],
  ): Promise<string[]>;
}

const logger = new Logger('LmsRecord');

/** A refusal before the first write: the same intent runs once the cause is gone. */
export function recordRefused(
  code: string,
  status = HttpStatus.CONFLICT,
): never {
  logger.warn(`lms_record_refused code=${code}`);
  throw Object.assign(
    new HttpException({ code, message: 'Not available.' }, status),
    { provenNoEffect: true as const },
  );
}
