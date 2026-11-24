// SyncQueueManager.removeDataKeys — the durable half of feature 26 FR-012.
//
// A replay checkpoint is merge-only (patchData), so a queued record written
// before the upload custody fix keeps its legacy uploadUrl, uploadUrlExpiresAt
// and uploadedPath forever. Removing a key must persist exactly like a patch:
// the Drift record that a fresh manager reloads must no longer carry it.
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/services/file_upload_models.dart'
    show legacyUploadCapabilityKeys;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart' show InMemorySyncQueueLock;

void main() {
  test('removeDataKeys drops the keys from the durable Drift record', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    SyncQueueManager newQueue() => SyncQueueManager(
          persistence: SyncQueueDriftStore(
            database: db,
            legacyStorage: FakeSecureStorage(),
            mayReplay: (_) => true,
          ),
          lock: InMemorySyncQueueLock(),
        );

    final queue = newQueue();
    await queue.init();
    await queue.enqueue(
      SyncOperation(
        id: 'legacy-upload',
        type: SyncOperationType.create,
        table: 'file_uploads',
        entityId: 'legacy-upload',
        tenantId: 'tenant-1',
        userId: 'user-1',
        organizationId: 'org-1',
        data: {
          'filePath': '/tmp/camera.jpg',
          'uploadUrl': 'https://uploads.test/object/legacy-object',
          'uploadUrlExpiresAt': 1,
          'uploadedPath': 'tenant/uploads/legacy-object',
          'uploadCategory': 'chat_attachment',
          'uploadFileName': 'camera.jpg',
          'uploadMimeType': 'image/jpeg',
          'uploadSizeBytes': 4,
          'uploadPutAcknowledged': false,
        },
      ),
    );

    await queue.removeDataKeys('legacy-upload', legacyUploadCapabilityKeys);
    // An unknown id is a no-op, exactly like patchData.
    await queue.removeDataKeys('nonexistent', legacyUploadCapabilityKeys);

    // A manager that reloads from the same Drift store models the next app
    // start: the removal must have been persisted, not just applied in memory.
    final reloaded = newQueue();
    await reloaded.init();
    final data = reloaded.all.single.data;
    for (final key in legacyUploadCapabilityKeys) {
      expect(data.containsKey(key), isFalse, reason: key);
    }
    expect(data['filePath'], '/tmp/camera.jpg');
    expect(data['uploadCategory'], 'chat_attachment');
  });
}
