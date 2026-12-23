// test/features/sync_repair/reset_path_fence_test.dart
//
// BP-OFFLINE-REPAIR-001 (FR-023): the delete takes only the rows the warning
// showed, and a delete that fails says so instead of looking finished.

import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';
import 'reset_path_host.dart';

/// Device storage that can start refusing writes.
class _FailingStorage extends FakeSecureStorage {
  bool failWrites = false;

  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) {
    if (failWrites) throw PlatformException(code: 'storage_write_failed');
    return super.write(key: key, value: value);
  }
}

Future<SyncQueueManager> _queue(
  FakeSecureStorage storage,
  InMemorySyncQueueLock lock,
) async {
  final queue = SyncQueueManager(storage: storage, lock: lock);
  await queue.init();
  return queue;
}

Future<SyncQueueManager> _ownQueue(
  FakeSecureStorage storage,
  InMemorySyncQueueLock lock,
) async {
  final queue = await _queue(storage, lock);
  await queue.enqueue(queuedOp('own-failed'));
  await queue.markFailed('own-failed', 'HTTP 400', permanent: true);
  await queue.enqueue(queuedOp('own-pending'));
  return queue;
}

void main() {
  testWidgets(
      'a row another isolate marked failed, which this screen never showed, '
      'survives the delete', (tester) async {
    final storage = FakeSecureStorage();
    final lock = InMemorySyncQueueLock();
    final queue = await _ownQueue(storage, lock);
    final background = await _queue(storage, lock);
    final server = AdvisoryServer();
    server.beforeReply = () => background.markFailed(
          'own-pending',
          'HTTP 400',
          permanent: true,
        );
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);
    // This isolate has not loaded the other one's write.
    await confirmWarning(tester);

    expect(server.requests, hasLength(1));
    expect(idsOf(await _queue(storage, lock)), {'own-pending'});
    expectAnnounced(find.text(en.syncRepairDone(1)));
  });

  testWidgets(
      'a delete that fails after the acknowledgement says nothing was deleted, '
      'and the retry keeps the intent', (tester) async {
    final storage = _FailingStorage();
    final lock = InMemorySyncQueueLock();
    final queue = await _ownQueue(storage, lock);
    final server = AdvisoryServer();
    server.beforeReply = () async => storage.failWrites = true;
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);
    await confirmWarning(tester);

    expectAnnounced(find.text('Deleting failed. Nothing was deleted.'));
    // Reported for diagnosis, not swallowed.
    expect(tester.takeException(), isA<PlatformException>());
    expect(find.byType(LinearProgressIndicator), findsNothing);
    expect(
      idsOf(await _queue(storage, lock)),
      {'own-failed', 'own-pending'},
    );

    server.beforeReply = null;
    storage.failWrites = false;
    await drainMessages(tester);
    await openResetWarning(tester);
    await confirmWarning(tester);

    expect(server.requests, hasLength(2));
    expect(server.requests.last.body, server.requests.first.body);
    expect(idsOf(await _queue(storage, lock)), {'own-pending'});
  });

  testWidgets("the banner's Copy holds no other school's row", (tester) async {
    final copied = captureClipboard();
    final queue = await mixedQueue();
    for (final (id, school) in const [
      ('other-school', 'org-b'),
      ('held', ''),
    ]) {
      await queue.enqueue(queuedOp(id).copyWith(organizationId: school));
      await queue.markFailed(id, 'HTTP 400', permanent: true);
    }
    await pumpBannerApp(tester, queue: queue, server: AdvisoryServer());

    await tester.tap(find.text('Copy'));
    await tester.pumpAndSettle();

    final export = jsonDecode(copied.single) as Map<String, dynamic>;
    final ids = {
      for (final change in export['failedChanges'] as List<dynamic>)
        (change as Map<String, dynamic>)['operationId'],
    };
    // A row with no school belongs to no other school, and the copy is the only
    // way to keep it: the repair screen does not offer it.
    expect(ids, {'own-failed', 'held'});
  });
}
