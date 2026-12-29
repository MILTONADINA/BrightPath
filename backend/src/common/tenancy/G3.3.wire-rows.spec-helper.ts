/**
 * INV-TENANCY-099: the feature 49 FR-018 wire prerequisite routes ADMIT NOBODY
 * in the shipped wiring: they are label-gated by RolesGuard and the activation
 * register refuses every holder. These rows claim no admission; they prove
 * those two refusals with no source replaced. The school proof and approver
 * behaviour behind them are proved in
 * alumni-wire-prerequisites.controller.spec.ts and
 * alumni-outcomes.module.approvers.spec.ts.
 */
import {
  PERSON,
  SCHOOL,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { UserRole } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { AlumniOutcomesActivationGuard } from '../../alumni-outcomes/alumni-outcomes-activation.guard';
import { AlumniWirePrerequisitesController } from '../../alumni-outcomes/alumni-wire-prerequisites.controller';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  answer,
  passRoles,
  personRequest,
} from './G3.3.approver-kit.spec-helper';
import {
  fromModule,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveWirePrerequisite: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireGuard(route, AlumniOutcomesActivationGuard);
  requireHandler(
    route,
    AlumniWirePrerequisitesController,
    'draft',
    'list',
    'publish',
  );
  const gate = await fromModule(AlumniOutcomesActivationGuard, {});
  const decide = (rows: Record<string, unknown>[]) =>
    answer(async () => {
      const req = personRequest(route, PERSON);
      await passRoles(route, rows, req);
      gate.canActivate(routeContext(route, req));
      return 'REACHED';
    });
  const label = {
    user_id: PERSON,
    tenant_id: TENANT,
    role: UserRole.ADMIN,
    organization_id: SCHOOL,
  };
  return {
    actual: {
      grantOnlyHolder: await decide([]),
      labelHolderUnderTheShippedRegister: await decide([label]),
    },
    expected: {
      grantOnlyHolder: '403 OPERATION.NOT_PERMITTED',
      labelHolderUnderTheShippedRegister: '404 RELEASE.OPERATION.DISABLED',
    },
  };
};
