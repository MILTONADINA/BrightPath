import {
  PlacementResultAppealOpenDto,
  PlacementResultAppealResolveDto,
  PlacementResultAppealResponseDto,
  PlacementResultVersionResponseDto,
} from './dto/placement-result.dto';
import { TvetPlacementResultAppealListResponseDto } from './dto/tvet-placement-reads.dto';

/** Swagger decorator arguments of TvetPlacementResultAppealController. */
export const CONTROLLER_FORBIDDEN = {
  description: 'PLACEMENT.CAPABILITY.UNGRANTED or PLACEMENT.ACTOR.CONFLICTED',
};
export const CONTROLLER_NOT_FOUND = {
  description: 'Unknown or out-of-scope placement, version or appeal',
};
export const LIST_OP = {
  summary:
    'Keyset page (max 100) of appeals, newest first, each with its pending state (capability placement.result.appeal.read)',
};
export const LIST_PARAM = { name: 'id', format: 'uuid' };
export const LIST_OK = { type: TvetPlacementResultAppealListResponseDto };
export const OPEN_OP = {
  summary:
    'Open an appeal against the latest published result version (capability placement.result.appeal.open; idempotent by intent_id)',
};
export const OPEN_PARAM = { name: 'id', format: 'uuid' };
export const OPEN_BODY = { type: PlacementResultAppealOpenDto };
export const OPEN_CREATED = { type: PlacementResultAppealResponseDto };
export const OPEN_CONFLICT = {
  description:
    'PLACEMENT.APPEAL.POLICY_UNCONFIGURED, PLACEMENT.APPEAL.WINDOW_CLOSED, PLACEMENT.APPEAL.EXISTS, WORKFLOW.VERSION.STALE, IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};
export const RESOLVE_OP = {
  summary:
    'Resolve an open appeal by appending a superseding result version (capability placement.result.appeal.resolve; idempotent by intent_id)',
};
export const RESOLVE_PARAM = { name: 'id', format: 'uuid' };
export const RESOLVE_PARAM_2 = { name: 'appealId', format: 'uuid' };
export const RESOLVE_BODY = { type: PlacementResultAppealResolveDto };
export const RESOLVE_CREATED = { type: PlacementResultVersionResponseDto };
export const RESOLVE_BAD_REQUEST = {
  description: 'A varied decision without a different outcome kind',
};
export const RESOLVE_CONFLICT = {
  description:
    'PLACEMENT.APPEAL.POLICY_UNCONFIGURED, PLACEMENT.APPEAL.NOT_OPEN, PLACEMENT.OUTCOME.RULE_UNMET, WORKFLOW.VERSION.STALE, IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};
