import type { ApiOperationOptions, ApiResponseOptions } from '@nestjs/swagger';
import {
  PrincipalDelegableSetView,
  PrincipalGrantDeliveriesView,
  PrincipalGrantPageView,
  PrincipalGrantRowView,
  PrincipalIssuedGrantView,
} from './dto/principal-access-response.dto';

/** Swagger decorator arguments of PrincipalCapabilitiesController. */
export const DELEGABLE_OPERATION: ApiOperationOptions = {
  summary:
    'Operations the caller may delegate at one scope, with the authority stamp',
};
export const DELEGABLE_200: ApiResponseOptions = {
  status: 200,
  type: PrincipalDelegableSetView,
  description: 'Delegable set; empty when the caller cannot issue',
};
export const ISSUE_OPERATION: ApiOperationOptions = {
  summary: 'Issue one effective-dated grant within the caller ceiling',
};
export const ISSUE_201: ApiResponseOptions = {
  status: 201,
  type: PrincipalIssuedGrantView,
  description: 'Grant with provenance and a separate delivery state',
};
export const ISSUE_403: ApiResponseOptions = {
  status: 403,
  description: 'Ceiling exceeded or self-escalation',
};
export const ISSUE_409: ApiResponseOptions = {
  status: 409,
  description: 'Duplicate, conflicting duty, stale grantor or intent reuse',
};
export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'List grants at one school (keyset, at most 100)',
};
export const LIST_200: ApiResponseOptions = {
  status: 200,
  type: PrincipalGrantPageView,
  description: 'One page of grants',
};
export const REVOKE_OPERATION: ApiOperationOptions = {
  summary:
    'Revoke one grant at a boundary; the principal and other grants stay',
};
/*
 * The three grant transitions (revocation, reinstatement, narrowing) answer
 * 201 (status unchanged) with the whole `access_grants` row the transition
 * helper re-reads or creates, or the earlier row on an intent replay.
 */
export const REVOKE_201: ApiResponseOptions = {
  status: 201,
  type: PrincipalGrantRowView,
  description: 'Revoked grant version',
};
export const REVOKE_404: ApiResponseOptions = {
  status: 404,
  description: 'Not found in the caller scope',
};
export const REVOKE_409: ApiResponseOptions = {
  status: 409,
  description: 'Version conflict',
};
export const REINSTATE_OPERATION: ApiOperationOptions = {
  summary:
    'Reinstate a revoked grant; a racing revocation gets a typed conflict',
};
export const REINSTATE_201: ApiResponseOptions = {
  status: 201,
  type: PrincipalGrantRowView,
  description: 'Reinstated grant version',
};
export const REINSTATE_409: ApiResponseOptions = {
  status: 409,
  description: 'Version conflict or stale grantor',
};
export const NARROW_OPERATION: ApiOperationOptions = {
  summary: 'Narrow one live grant at an effective boundary (disabled in V1)',
};
export const NARROW_201: ApiResponseOptions = {
  status: 201,
  type: PrincipalGrantRowView,
  description: 'Narrower grant version; history kept',
};
export const NARROW_404: ApiResponseOptions = {
  status: 404,
  description: 'Operation disabled or grant not found',
};
export const DELIVERIES_OPERATION: ApiOperationOptions = {
  summary: 'Notification delivery facts for one grant (never acceptance)',
};
export const DELIVERIES_200: ApiResponseOptions = {
  status: 200,
  type: PrincipalGrantDeliveriesView,
  description: 'Grant status and delivery states',
};
