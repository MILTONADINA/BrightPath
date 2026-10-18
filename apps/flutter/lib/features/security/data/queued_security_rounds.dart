import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/sync_operation.dart';
import '../models/security_round.dart';
export 'security_round_day.dart' show roundsForToday;

List<SecurityRound> queuedSecurityRounds(List<SyncOperation> operations) => [
      for (final op in operations)
        SecurityRound.fromJson(op.data).copyWithLocalSyncStatus(op.status.name),
    ];

List<SecurityRound> mergeSecurityRounds(
  List<SecurityRound> server,
  List<SecurityRound> queued,
) =>
    mergeQueuedRecords(server, queued, (round) => round.id);
