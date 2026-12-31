import { publicationRouteCases } from './publication-http.cases.spec-helper';

// J119 (feature 04 FR-026, with FR-022 and FR-023): the school's named people
// record and publish the expiry policy through real routes.

describe('EXPIRY policy set-up routes', () => publicationRouteCases('EXPIRY'));
