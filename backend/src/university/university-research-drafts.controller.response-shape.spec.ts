import type {
  research_draft_objects,
  research_ethics_approvals,
} from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchDraftsController } from './university-research-drafts.controller';
import { UniversityResearchDraftsService } from './university-research-drafts.service';
import { UniversityResearchDraftAccessService } from './university-research-draft-access.service';
import {
  AT,
  INTENT,
  ORG,
  OTHER_ID,
  PROJECT,
  ROW_ID,
  STAFF,
  TENANT,
  USER,
  asPrisma,
  createReturns,
  createdData,
  fakePrisma,
  researchContext,
  seedCallerStaff,
  seedProject,
} from './university-research-shape.spec-helper';

/**
 * INV-CONTRACT-023: draft registration and scan publish `draftView` (never
 * the object reference); the capability read publishes `issueDraftCapability`.
 */
describe('INV-CONTRACT-023 university research draft responses match their published DTOs', () => {
  const draft: research_draft_objects = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    version: 1,
    parent_version: null,
    content_digest: 'd'.repeat(64),
    object_ref: 'storage://private/object',
    quarantine_state: 'pending_scan',
    classification: 'confidential',
    retention_days: 365,
    recorded_by: STAFF,
    intent_id: INTENT,
    intent_digest: 'digest',
    created_at: AT,
  };
  const approval: research_ethics_approvals = {
    id: OTHER_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    scope: ['people'],
    site_ids: [],
    valid_from: AT,
    valid_to: null,
    state: 'active',
    state_changed_at: null,
    state_intent_id: null,
    state_intent_digest: null,
    intent_id: OTHER_ID,
    intent_digest: 'digest',
    recorded_by: USER,
    recorded_at: AT,
  };

  function world() {
    const fake = fakePrisma();
    seedProject(fake);
    seedCallerStaff(fake);
    const prisma = asPrisma(fake);
    return {
      fake,
      drafts: new UniversityResearchDraftsService(prisma),
      access: new UniversityResearchDraftAccessService(prisma),
    };
  }

  it('createDraft: first registration, replay, and a revision with a parent', async () => {
    const { fake, drafts } = world();
    fake.research_ethics_approvals.findMany.mockResolvedValue([approval]);
    createReturns(fake.research_draft_objects, draft);
    const dto = {
      intent_id: INTENT,
      content_digest: 'd'.repeat(64),
      object_ref: 'storage://private/object',
      classification: 'confidential' as const,
      retention_days: 365,
      subjects: ['people' as const],
    };
    const first = await drafts.createDraft(researchContext(), PROJECT, dto);
    const digest = createdData(fake.research_draft_objects).intent_digest;
    fake.research_draft_objects.findFirst.mockResolvedValueOnce({
      ...draft,
      intent_digest: digest,
    });
    const replay = await drafts.createDraft(researchContext(), PROJECT, dto);
    fake.research_draft_objects.findFirst.mockResolvedValueOnce({
      ...draft,
      version: 2,
      parent_version: 1,
      intent_digest: digest,
    });
    const revision = await drafts.createDraft(researchContext(), PROJECT, dto);
    expect(revision.parent_version).toBe(1);
    expect(fake.research_draft_objects.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay, revision]) {
      expect(
        routeResponseMismatches(
          UniversityResearchDraftsController,
          'createDraft',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('recordScan: the recorded outcome and its repeat', async () => {
    const { fake, access } = world();
    fake.research_draft_objects.findFirst.mockResolvedValueOnce(draft);
    const moved = await access.recordScan(researchContext(), PROJECT, ROW_ID, {
      state: 'usable',
    });
    fake.research_draft_objects.findFirst.mockResolvedValueOnce({
      ...draft,
      quarantine_state: 'usable',
    });
    const repeat = await access.recordScan(researchContext(), PROJECT, ROW_ID, {
      state: 'usable',
    });
    for (const body of [moved, repeat]) {
      expect(
        routeResponseMismatches(
          UniversityResearchDraftsController,
          'recordScan',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('capability: an exact capability for a usable draft', async () => {
    const { fake, access } = world();
    fake.research_draft_objects.findFirst.mockResolvedValue({
      ...draft,
      quarantine_state: 'usable',
    });
    fake.research_data_grants.findMany.mockResolvedValue([
      { purpose: 'draft_access' },
    ]);
    const body = await access.capability(
      researchContext(),
      PROJECT,
      ROW_ID,
      300,
    );
    expect(
      routeResponseMismatches(
        UniversityResearchDraftsController,
        'capability',
        body,
      ),
    ).toEqual([]);
  });
});
