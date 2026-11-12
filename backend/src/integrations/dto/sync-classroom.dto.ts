/**
 * Body for POST /integrations/google-classroom/sync (feature 73 US-73.2).
 *
 * Deliberately empty: the portal no longer forwards courses it fetched from
 * the provider, and the backend never trusts a browser-supplied provider
 * payload. A server-side sync reads the provider with the stored credential.
 */
export class SyncClassroomDto {}
