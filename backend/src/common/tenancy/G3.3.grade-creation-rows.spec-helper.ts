import { ClassesGradeLevelsController } from '../../classes/classes-grade-levels.controller';
import { ClassesService } from '../../classes/classes.service';
import { RolesGuard } from '../../auth/roles.guard';
import {
  grantWorld,
  PERSON as STAFF,
  SCHOOL,
  TENANT,
  SIBLING,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { admission, scenarios } from './G3.3.admission-http.spec-helper';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveGradeCreation: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(route, ClassesGradeLevelsController, 'createGradeLevel');
  return scenarios(async (attempt) => {
    const w = grantWorld();
    w.db.$queryRaw = () =>
      Promise.resolve([
        {
          factor_id: 'f',
          elevated_at: new Date(),
          principal_epoch: 0,
          has_verified_factor: true,
        },
      ]);
    if (attempt !== 'noGrant') {
      const row = w.grant({
        role: 'school_administrator',
        operations: ['BP-ACADEMIC-LEVEL-001'],
        organization_id: attempt === 'foreign' ? SIBLING : SCHOOL,
      });
      if (attempt === 'afterRevocation') w.revoke(row);
    }
    const reached = jest.fn(() => Promise.resolve({}));
    const answer = await admission(route, attempt, {
      controller: ClassesGradeLevelsController,
      principal: STAFF,
      tenant: TENANT,
      school: SCHOOL,
      prisma: w.db,
      reached,
      providers: [
        { provide: ClassesService, useValue: { createGradeLevel: reached } },
      ],
    });
    if (answer === 'ADMIT')
      expect(reached).toHaveBeenCalledWith(
        STAFF,
        expect.objectContaining({ organization_id: SCHOOL }),
        SCHOOL,
      );
    return answer;
  });
};
