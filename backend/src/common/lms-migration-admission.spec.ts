import {
  LMS_PARTITION_TABLES,
  protectedPartitionFor,
} from '../lms/lms-migration-admission.helper';

describe('lms migration admission (US-66.2 / FR-004)', () => {
  it('FR-004: protected column names map to their partition', () => {
    expect(protectedPartitionFor('answer_key')).toBe(
      LMS_PARTITION_TABLES.answer_key,
    );
    expect(protectedPartitionFor('correct_answers')).toBe(
      LMS_PARTITION_TABLES.answer_key,
    );
    expect(protectedPartitionFor('moderation_evidence')).toBe(
      LMS_PARTITION_TABLES.moderation,
    );
    expect(protectedPartitionFor('research_data')).toBe(
      LMS_PARTITION_TABLES.research,
    );
    expect(protectedPartitionFor('title')).toBeNull();
  });
});
