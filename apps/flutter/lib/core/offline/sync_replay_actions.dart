/// Typed mutations that share the custom `messages` replay channel because
/// the backend's generic `/sync/record` endpoint does not accept these tables.
const offlineActionKey = 'offlineAction';
const createConversationOfflineAction = 'createConversation';
const createSecurityIncidentOfflineAction = 'createSecurityIncident';
