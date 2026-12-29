import 'sync_operation.dart';

/// Shown when keep mine cannot apply to a register. A sync push never changes a
/// mark on a register that has left draft (the server's rule, by design); the
/// correction step does, and it is done online.
const registerCorrectionMessage =
    'This register has already been submitted, so changing a mark needs the '
    'correction step, which you do online. Your change is kept on this device '
    'and was not saved to the school.';

/// True when the server row [op] was last refused against would refuse the
/// write on any base: an approved register takes no entries, and a submitted or
/// completed one takes no changed mark. New pupils can still be added to the
/// latter. False when the server row is not known well enough to tell.
bool needsRegisterCorrection(SyncOperation op) {
  if (op.table != 'attendance_records') return false;
  final record = op.conflict.server?.record;
  final status = record?['status'];
  final mine = op.data['entries'];
  if (status == null || status == 'draft' || mine is! List) return false;
  if (status == 'approved') return mine.isNotEmpty;
  final theirs = {
    for (final entry in (record?['entries'] as List? ?? const [])
        .whereType<Map<dynamic, dynamic>>())
      entry['student_id']: entry['status'],
  };
  return mine.whereType<Map<dynamic, dynamic>>().any((entry) {
    final prior = theirs[entry['student_id']];
    return prior != null && prior != entry['status'];
  });
}
