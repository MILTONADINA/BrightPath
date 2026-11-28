import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniMentorshipController } from './alumni-mentorship.controller';
import { AlumniMentorshipMatchService } from './alumni-mentorship-match.service';
import { ALUMNI_COLUMNS } from './alumni-shape-columns.spec-helper';
import { shapeDb } from './alumni-shape.spec-helper';

/** INV-CONTRACT-023: offer, request, proposal and the review queue publish what the match service returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const MENTOR = '44444444-4444-4444-8444-444444444444';
const MENTEE = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL, actorId: MENTOR };
const ALUMNUS = '66666666-6666-4666-8666-666666666666';
const LEARNER = '77777777-7777-4777-8777-777777777777';
const REVIEWER = '88888888-8888-4888-8888-888888888888';

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AlumniMentorshipController, handler, value),
  ).toEqual([]);

describe('INV-CONTRACT-023 alumni mentorship responses match their published DTOs', () => {
  it('offer, request, propose (first write and replay) and the proposal queue', async () => {
    const db = shapeDb(ALUMNI_COLUMNS);
    const grants = { currentPurposeGrant: async () => 'grant-ref-1' } as never;
    const identity = {
      boundAlumniId: async () => ALUMNUS,
      learnerEligibility: async () => ({
        learnerId: LEARNER,
        basis: 'ENROLLED_ADULT',
        guardianConsentId: null,
      }),
    } as never;
    const service = new AlumniMentorshipMatchService(
      db.prisma,
      grants,
      identity,
    );
    const offerBody = {
      intent_id: 'b7777777-7777-4777-8777-777777777777',
      expertise: 'Civil engineering',
      programme: 'BSc Engineering',
      availability: 'Two evenings a month',
    };
    const offer = await service.createOffer(SCOPE, offerBody);
    const offerReplay = await service.createOffer(SCOPE, offerBody);
    expect(offerReplay).toEqual(offer);
    const learner = { ...SCOPE, actorId: MENTEE };
    const requestBody = {
      intent_id: 'b8888888-8888-4888-8888-888888888888',
      programme: 'BSc Engineering',
    };
    const request = await service.createRequest(learner, requestBody);
    const requestReplay = await service.createRequest(learner, requestBody);
    expect(requestReplay).toEqual(request);
    const reviewer = { ...SCOPE, actorId: REVIEWER };
    const pair = { request_id: request.id, offer_id: offer.id };
    const proposal = await service.createProposal(reviewer, pair);
    const proposalReplay = await service.createProposal(reviewer, pair);
    expect(proposalReplay).toEqual(proposal);
    const page = await service.listProposals(reviewer, 25);
    const own = await service.listProposals(SCOPE, 25);
    expect(page.data).toHaveLength(1);
    expect(own.data).toHaveLength(0);
    for (const value of [offer, offerReplay]) check('offer', value);
    for (const value of [request, requestReplay]) check('request', value);
    for (const value of [proposal, proposalReplay]) check('propose', value);
    for (const value of [page, own]) check('proposals', value);
  });
});
