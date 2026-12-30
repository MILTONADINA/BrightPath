import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { shapeDb } from '../alumni/alumni-shape.spec-helper';
import { AlumniChaptersController } from './alumni-chapters.controller';
import { AlumniChaptersService } from './alumni-chapters.service';

/** INV-CONTRACT-023: chapter creation publishes what AlumniChaptersService.create returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const CTX = { tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR };

describe('INV-CONTRACT-023 alumni chapter responses match their published DTOs', () => {
  it('create (first write and replay) is the chapter view', async () => {
    const db = shapeDb();
    const service = new AlumniChaptersService(db.prisma);
    const dto = {
      organization_id: SCHOOL,
      intent_id: '55555555-5555-4555-8555-555555555555',
      name: 'Nairobi chapter',
      region_level: 'COUNTRY' as const,
      region_code: 'KE',
      international: false,
      purpose_grant_ref: 'purpose-1',
      cohort_grant_ref: 'cohort-1',
    };
    const created = await service.create(CTX, dto);
    const replayed = await service.create(CTX, dto);
    expect(replayed).toEqual(created);
    expect(db.rows('alumni_chapters')).toHaveLength(1);
    for (const body of [created, replayed]) {
      expect(
        routeResponseMismatches(AlumniChaptersController, 'create', body),
      ).toEqual([]);
    }
  });
});
