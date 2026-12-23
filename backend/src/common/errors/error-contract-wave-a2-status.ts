/**
 * BP-ERROR-CONTRACT-001: the statuses of the wiring wave a2 rows that have no
 * ErrorCode member. ERROR_STATUS_MAP spreads this in, so a row's documented
 * status and the status DomainException sends cannot differ. No imports: the
 * file that spreads it is imported by the rows.
 */
export const WAVE_A2_ERROR_STATUS = Object.freeze({
  'VALIDATION.UNPROCESSABLE': 422,
});
