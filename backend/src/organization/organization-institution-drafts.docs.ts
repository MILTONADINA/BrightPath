export const DRAFT_IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description:
    'Bound to intent_id; a reused key with a different body answers 409.',
};
export const LEAF_PARAM = {
  name: 'id',
  format: 'uuid',
  description: 'Leaf organization id',
};
