/// Typed mutations that share the custom `messages` replay channel because
/// the backend's generic `/sync/record` endpoint does not accept these tables.
const offlineActionKey = 'offlineAction';
const createConversationOfflineAction = 'createConversation';
const createSecurityIncidentOfflineAction = 'createSecurityIncident';

/// Feature 38 allowlisted native custody/incident captures (spec: Security,
/// Privacy & Offline). Each replays only through its typed transport endpoint
/// with the client-minted id captured at the stop.
const transportBoardingOfflineAction = 'transport_boarding.record';
const transportAlightingOfflineAction = 'transport_alighting.record';
const transportIncidentOfflineAction = 'transport_incident.record';
const transportOfflineActions = <String>{
  transportBoardingOfflineAction,
  transportAlightingOfflineAction,
  transportIncidentOfflineAction,
};
