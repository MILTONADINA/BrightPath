/**
 * Route paths of the transfer screens. The route table is owned by the portal-progression
 * group, which registers these paths with the pages exported from ./index.ts (route snippet in
 * .git/p5-stage/portal/admin.routes.snippet.tsx); this file only
 * builds links between the three screens.
 */
export const TRANSFER_ROUTE_PATHS = {
  list: '/learner-membership/transfers',
  detail: '/learner-membership/transfers/:transferId',
  handover: '/learner-membership/transfers/:transferId/handover',
} as const;

export function transferDetailPath(transferId: string): string {
  return `${TRANSFER_ROUTE_PATHS.list}/${encodeURIComponent(transferId)}`;
}

export function transferHandoverPath(transferId: string): string {
  return `${transferDetailPath(transferId)}/handover`;
}
