import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/sync_operation.dart';
import '../models/security_round.dart';

List<SecurityRound> queuedSecurityRounds(List<SyncOperation> operations) => [
      for (final op in operations)
        SecurityRound.fromJson(op.data).copyWithLocalSyncStatus(op.status.name),
    ];

List<SecurityRound> mergeSecurityRounds(
  List<SecurityRound> server,
  List<SecurityRound> queued,
) =>
    mergeQueuedRecords(server, queued, (round) => round.id);

List<SecurityRound> roundsForToday(List<SecurityRound> rounds) {
  final now = DateTime.now();
  return rounds.where((round) {
    final instant = DateTime.tryParse(round.roundTime ?? '')?.toLocal();
    return instant != null &&
        instant.year == now.year &&
        instant.month == now.month &&
        instant.day == now.day;
  }).toList();
}
