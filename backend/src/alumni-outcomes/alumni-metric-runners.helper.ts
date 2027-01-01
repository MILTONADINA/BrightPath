/** The stored-intent content of the two metric containment acts. */
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import { outcomeRunner } from './alumni-outcome-act.helper';
import type { AlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import type {
  AlumniOutcomesKillSwitchDto,
  AlumniOutcomesWithdrawMetricDto,
} from './dto/alumni-outcomes-metric.dto';

export function withdrawRunner(
  req: RoleScopedRequest,
  ctx: AlumniOutcomesContext,
  metricId: string,
  dto: AlumniOutcomesWithdrawMetricDto,
) {
  return outcomeRunner(req, ctx, {
    act: 'METRIC_WITHDRAW',
    capability: CAP.METRIC_WITHDRAW,
    intentId: dto.intent_id,
    content: {
      metricId,
      expected_version: dto.expected_version,
      reason_code: dto.reason_code,
      correction_ref: dto.correction_ref,
    },
  });
}

export function killSwitchRunner(
  req: RoleScopedRequest,
  ctx: AlumniOutcomesContext,
  metricId: string,
  dto: AlumniOutcomesKillSwitchDto,
) {
  return outcomeRunner(req, ctx, {
    act: 'METRIC_KILL_SWITCH',
    capability: CAP.METRIC_KILL_SWITCH,
    intentId: dto.intent_id,
    content: { metricId, expected_version: dto.expected_version },
  });
}
