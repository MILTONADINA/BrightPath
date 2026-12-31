import { publicationRouteCases } from './publication-http.cases.spec-helper';

// J118 (feature 04 FR-026, with FR-022 and FR-023): the school's named people
// record and publish evidence criteria and offer terms through real routes.

describe.each(['EVIDENCE_CRITERIA', 'OFFER_TERMS'] as const)(
  '%s policy set-up routes',
  (kind) => publicationRouteCases(kind),
);
