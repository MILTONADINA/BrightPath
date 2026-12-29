/** OpenAPI texts of the academic-programme routes. */

export const DRAFT_NOT_FOUND = {
  description:
    'ACADEMIC_PROGRAMME_DEPARTMENT_NOT_FOUND or ACADEMIC_PROGRAMME_NOT_FOUND',
};

export const DRAFT_CONFLICT = {
  description:
    'ACADEMIC_PROGRAMME_KEY_REUSED, _IDENTITY_CHANGE_REFUSED or _CODE_TAKEN',
};

export const PUBLISH_FORBIDDEN = {
  description:
    'ACADEMIC_PROGRAMME_SELF_PUBLISH_REFUSED or ACADEMIC_PROGRAMME_APPROVER_REQUIRED',
};

export const PUBLISH_CONFLICT = {
  description:
    'ACADEMIC_PROGRAMME_STALE_BASE, _ALREADY_PUBLISHED, _KEY_REUSED, _IDENTITY_CHANGE_REFUSED, _CODE_TAKEN or _CHANGED_CONCURRENTLY',
};

export const PAGE = { description: 'Keyset page, at most 100 rows' };
