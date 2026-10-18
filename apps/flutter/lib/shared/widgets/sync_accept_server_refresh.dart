import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/offline/sync_conflict_refresh.dart';
import '../../core/offline/sync_operation.dart';
import '../../features/grades/providers/grade_entry_provider.dart';
import '../../features/grades/providers/grades_view_provider.dart';

/// Removes editor state capable of replaying the just-rejected local value,
/// then awaits any mounted feature whose state must be reloaded from server.
Future<void> refreshBeforeAcceptingServer(
  WidgetRef ref,
  SyncOperation operation,
) async {
  if (operation.table == 'grades') {
    ref.invalidate(gradeEntryProvider);
    ref.invalidate(gradesProvider);
  }
  await ref.read(syncConflictRefreshRegistryProvider).refresh(operation);
}
