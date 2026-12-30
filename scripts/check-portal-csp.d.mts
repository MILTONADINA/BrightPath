/** Types for the one export the portal E2E specs import from check-portal-csp.mjs. */
export interface PortalPolicyBuildServer {
  readonly origin: string;
  close(): Promise<void>;
}

export function startPortalPolicyBuildServer(dist: string): Promise<PortalPolicyBuildServer>;
