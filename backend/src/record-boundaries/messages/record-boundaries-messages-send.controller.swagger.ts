/** Swagger decorator arguments for RecordBoundariesMessagesSendController, one constant per decorator use. */
export const SEND_CLASS_OPERATION = {
  summary:
    'Send a class message to the server-derived current guardian audience (idempotent by intent_id)',
};

export const SEND_CLASS_BAD_REQUEST = {
  status: 400,
  description: 'Unknown field (for example a recipient list) or invalid value',
};

export const SEND_CLASS_NOT_FOUND = {
  status: 404,
  description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
};

export const SEND_CLASS_CONFLICT = {
  status: 409,
  description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};

export const SEND_CLASS_UNPROCESSABLE = {
  status: 422,
  description:
    'MESSAGE.AUDIENCE.EMPTY, MESSAGE.AUDIENCE.SIZE_EXCEEDED or MESSAGE.ATTACHMENT.NOT_ACCEPTED',
};

export const SEND_DIRECT_OPERATION = {
  summary:
    'Send a direct in-app message within a current two-party school relationship',
};

export const SEND_DIRECT_NOT_FOUND = {
  status: 404,
  description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
};

export const SEND_GROUP_OPERATION = {
  summary:
    'Send a message to an explicitly managed group (refused: rules undefined)',
};
