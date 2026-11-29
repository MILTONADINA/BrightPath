import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AdmissionsAppealController } from './admissions-appeal.controller';
import { AdmissionsAppealService } from './admissions-appeal.service';
import {
  admissionsShapePrisma,
  admitAllScope,
  silentAudit,
} from './testing/admissions-shape.spec-helper';

/** INV-CONTRACT-023: file and resolve publish what `toAppealView` returns. */
const TENANT = '10000000-0000-4000-8000-000000000a01';
const SCHOOL = '20000000-0000-4000-8000-000000000a01';
const DECISION = '60000000-0000-4000-8000-000000000a01';
const APPLICATION = '30000000-0000-4000-8000-000000000a01';
const FILER = '50000000-0000-4000-8000-000000000a01';
const REVIEWER = '50000000-0000-4000-8000-000000000a02';

describe('INV-CONTRACT-023 admissions appeal responses match their published DTOs', () => {
  it('file (first write and replay) and resolve (resolved_at set)', async () => {
    const prisma = admissionsShapePrisma({
      admission_decisions: [
        {
          id: DECISION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          decided_by: '50000000-0000-4000-8000-000000000a03',
        },
      ],
    });
    const service = new AdmissionsAppealService(
      prisma as never,
      silentAudit,
      admitAllScope,
    );
    const file = () =>
      service.fileAppeal(
        TENANT,
        DECISION,
        { organization_id: SCHOOL, reason: 'Late evidence', intent_id: 'ap-1' },
        FILER,
      );
    const filed = await file();
    const replayed = await file();
    expect(filed.resolved_at).toBeNull();
    for (const body of [filed, replayed]) {
      expect(
        routeResponseMismatches(AdmissionsAppealController, 'fileAppeal', body),
      ).toEqual([]);
    }
    const resolved = await service.resolveAppeal(
      TENANT,
      filed.id,
      {
        organization_id: SCHOOL,
        resolution: 'CONFIRMED',
        reason: 'Decision stands',
        intent_id: 'ap-2',
      } as never,
      REVIEWER,
    );
    expect(resolved.resolved_at).toBeInstanceOf(Date);
    expect(
      routeResponseMismatches(
        AdmissionsAppealController,
        'resolveAppeal',
        resolved,
      ),
    ).toEqual([]);
  });
});
