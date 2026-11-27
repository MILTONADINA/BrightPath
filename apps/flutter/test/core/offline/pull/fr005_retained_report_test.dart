// FR-005 (BP-OFFLINE-DOCUMENT-CUSTODY-001): a retained report shows its as-of
// identity, locks or purges at expiry or revocation, and offline viewing never
// renews read authority or implies current data. Written, not run.
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/pull/retained_report_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import 'pull_fakes.dart';

const id = '3b241101-e2bb-4255-8caf-4136c566a962';
final t0 = DateTime.utc(2026, 11, 1, 8);

Map<String, dynamic> view({DateTime? expires, bool renewed = false}) => {
      'success': true,
      'data': {
        'reportId': id,
        'reportKind': 'class_register',
        'asOfIdentity': 'register@2026-11-01T08:00Z#v3',
        'asOfObservedAt': t0.toIso8601String(),
        'expiresAt':
            (expires ?? t0.add(const Duration(days: 2))).toIso8601String(),
        'readAuthority': renewed ? 'RENEWED' : 'NOT_RENEWED',
        'currentDataImplied': false,
      },
    };

void main() {
  late FakeSecureStorage storage;
  late PartitionFence fence;
  late DateTime wall;
  late Future<Response<dynamic>> Function(String) get;

  RetainedReportClient client() => RetainedReportClient(
        get: (p) => get(p),
        storage: storage,
        fence: fence,
        profileEnabled: true,
        wallClock: () => wall,
      );

  setUp(() {
    storage = FakeSecureStorage();
    fence = PartitionFence()..activate(partition());
    wall = t0.add(const Duration(hours: 1));
    get = (p) async => ok(view(), p);
  });

  test('online read shows the as-of identity and never claims currency',
      () async {
    final r = await client().open(partition(), id, online: true);
    expect(r.isVisible, isTrue);
    expect(r.copy!.asOfIdentity, 'register@2026-11-01T08:00Z#v3');
    expect(r.copy!.toJson()['readAuthority'], 'NOT_RENEWED');
    expect(r.copy!.toJson()['currentDataImplied'], isFalse);
  });

  test('offline viewing uses the copy and never extends its expiry', () async {
    await client().open(partition(), id, online: true);
    get = (p) async => throw StateError('no network call allowed offline');
    final r = await client().open(partition(), id, online: false);
    expect(r.offline, isTrue);
    expect(r.copy!.expiresAt, t0.add(const Duration(days: 2)));
  });

  test('a later online read cannot extend the expiry', () async {
    await client().open(partition(), id, online: true);
    get = (p) async => ok(view(expires: t0.add(const Duration(days: 30))), p);
    final r = await client().open(partition(), id, online: true);
    expect(r.copy!.expiresAt, t0.add(const Duration(days: 2)));
  });

  test('expiry locks and purges the local copy offline', () async {
    await client().open(partition(), id, online: true);
    wall = t0.add(const Duration(days: 3));
    final r = await client().open(partition(), id, online: false);
    expect(r.lockReason, 'REPORT_EXPIRED');
    wall = t0.add(const Duration(hours: 2));
    expect(
      (await client().open(partition(), id, online: false)).lockReason,
      'NOT_RETAINED',
    );
  });

  test('revocation observed online purges the copy', () async {
    await client().open(partition(), id, online: true);
    get = (p) async => throw refusal(p, 403, 'SYNC.REPORT.REVOKED');
    final r = await client().open(partition(), id, online: true);
    expect(r.lockReason, 'SYNC.REPORT.REVOKED');
    expect(
      (await client().open(partition(), id, online: false)).isVisible,
      isFalse,
    );
  });

  test('a clock set back locks instead of buying time', () async {
    wall = t0.add(const Duration(days: 1));
    await client().open(partition(), id, online: true);
    wall = t0;
    final r = await client().open(partition(), id, online: false);
    expect(r.lockReason, 'CLOCK_ROLLBACK');
  });

  test('a server view claiming renewed authority is refused', () async {
    get = (p) async => ok(view(renewed: true), p);
    final r = await client().open(partition(), id, online: true);
    expect(r.lockReason, 'REPORT_UNREADABLE');
  });

  test('another partition cannot read the copy', () async {
    await client().open(partition(), id, online: true);
    final other = partition(principal: 'user-b');
    fence.activate(other);
    final r = await client().open(other, id, online: false);
    expect(r.lockReason, 'NOT_RETAINED');
    expect(
      (await client().open(partition(), id, online: false)).lockReason,
      'PARTITION_FENCED',
    );
  });
}
