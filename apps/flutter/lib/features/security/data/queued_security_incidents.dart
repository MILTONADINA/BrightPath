import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../models/security_incident.dart';

List<SecurityIncident> queuedSecurityIncidents(
  List<SyncOperation> operations,
) =>
    [
      for (final operation in operations)
        if (operation.data[offlineActionKey] ==
            createSecurityIncidentOfflineAction)
          SecurityIncident.fromJson(operation.data)
              .copyWithLocalSyncStatus(operation.status.name),
    ];

List<SecurityIncident> mergeSecurityIncidents(
  List<SecurityIncident> server,
  List<SecurityIncident> queued,
) =>
    mergeQueuedRecords(server, queued, (incident) => incident.id);
