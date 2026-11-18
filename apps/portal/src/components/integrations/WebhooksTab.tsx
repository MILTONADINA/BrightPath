import { WebhooksView } from "@/components/integrations/webhooks/WebhooksView";

/**
 * Integrations > Webhooks tab (feature 76). Renders the tenant-administrator
 * view backed by the NestJS /integrations/webhooks routes. The legacy
 * communication-settings path with a client-supplied secret is no longer
 * reachable from here (FR-003). IntegrationsManagement mounts this tab only
 * behind WEBHOOKS_ADMITTED, and the server denies first regardless.
 */
export function WebhooksTab() {
  return <WebhooksView />;
}
