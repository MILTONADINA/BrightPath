// AC6 (sign-out): the generic wipe empties the pulled-row table, on an explicit
// sign-out and on an involuntary session loss (FR-004).
import 'package:brightpath/core/auth/auth_offline_wipe.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

final _wipeProvider = Provider<Future<void> Function()>(
  (ref) => () => wipeOfflineData(ref),
);

void main() {
  test(
    'BP-OFFLINE-PRELOAD-001 FR-004: signing out empties the pulled-row table',
    () async {
      final db = AppDatabase(NativeDatabase.memory());
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      final container = ProviderContainer(
        overrides: [
          appDatabaseProvider.overrideWithValue(db),
          syncQueueProvider.overrideWithValue(queue),
        ],
      );
      addTearDown(() async {
        container.dispose();
        await db.close();
      });
      await db.into(db.pulledRows).insert(
            PulledRowsCompanion.insert(
              partitionKey: 'p',
              sourceTable: 'students',
              rowId: 's1',
              data: '{}',
              byteCount: 2,
            ),
          );

      await container.read(_wipeProvider)();

      expect(await db.select(db.pulledRows).get(), isEmpty);
    },
  );
}
