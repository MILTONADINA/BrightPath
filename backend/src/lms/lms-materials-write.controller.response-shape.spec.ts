import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';

/** INV-CONTRACT-023: the draft edit publishes what LmsMaterialDraftService.editDraft returns. */
const TENANT = '00000000-0000-4000-8000-0000000000f1';
const SCHOOL = '00000000-0000-4000-8000-0000000000f2';
const AUTHOR = '00000000-0000-4000-8000-0000000000f3';
const MATERIAL = '00000000-0000-4000-8000-0000000000f4';
const TEACHER = [{ role: 'teacher', organization_id: SCHOOL }];

function build(over: Record<string, unknown> = {}) {
  const material = {
    id: MATERIAL,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    uploaded_by: AUTHOR,
    title: 'Fractions',
    category: 'notes',
    description: null,
    description_locale: null,
    uploader_assignment_version: 'sa1:old',
    publication_state: 'draft',
    publication_version_no: 3,
    ...over,
  };
  const prisma = {
    course_materials: {
      findFirst: jest.fn().mockResolvedValue(material),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_content_policies: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'p1',
        categories: ['notes', 'worksheet'],
        locales: ['en'],
        description_min_chars: 0,
        description_max_chars: 40,
        review_separation_required: true,
      }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(TEACHER) },
  };
  return new LmsMaterialDraftService(prisma as never);
}

describe('INV-CONTRACT-023 LMS material write responses match their published DTOs', () => {
  it('editDraft: a title-only edit and a full metadata edit of a draft', async () => {
    const actor = { tenantId: TENANT, userId: AUTHOR, roleRows: TEACHER };
    const titled = await build().editDraft(actor, MATERIAL, {
      base_version: 3,
      title: 'Fractions II',
    });
    const described = await build().editDraft(actor, MATERIAL, {
      base_version: 3,
      category: 'worksheet',
      description: 'Halves and quarters',
      description_locale: 'en',
    });
    expect(titled).toEqual({ id: MATERIAL, state: 'draft', version_no: 3 });
    expect([
      ...routeResponseMismatches(
        LmsMaterialsWriteController,
        'editDraft',
        titled,
      ),
      ...routeResponseMismatches(
        LmsMaterialsWriteController,
        'editDraft',
        described,
      ),
    ]).toEqual([]);
  });
});
