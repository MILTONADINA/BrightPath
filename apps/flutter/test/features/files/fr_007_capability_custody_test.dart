// FR-007 (BP-FILE-CAPABILITY-CUSTODY-001) client half.
// Gherkin: US-15.3 BP-FILE-CAPABILITY-CUSTODY-AC-001, 0327-R06-AC-001,
// 0328-R02-AC-001. Server half: backend/src/files/lifecycle/
// fr-007-capability-custody.spec.ts.
import 'dart:typed_data';

import 'package:brightpath/features/files/data/file_reservation_transport.dart';
import 'package:brightpath/features/files/data/file_upload_capability.dart';
import 'package:brightpath/features/files/data/file_upload_checkpoint.dart';
import 'package:brightpath/features/files/data/file_upload_client.dart';
import 'package:flutter_test/flutter_test.dart';

const _ref = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const _principal = FileUploadPrincipal(tenantId: 't-1', principalId: 'u-1');

class _MemoryCheckpoints implements FileUploadCheckpointStore {
  final rows = <String, FileUploadCheckpoint>{};
  @override
  Future<void> save(FileUploadCheckpoint c) async => rows[c.reservationRef] = c;
  @override
  Future<FileUploadCheckpoint?> load(String ref) async => rows[ref];
  @override
  Future<void> delete(String ref) async => rows.remove(ref);
  @override
  Future<void> purgeExcept(FileUploadPrincipal p) async =>
      rows.removeWhere((_, c) => !c.belongsTo(p));

  /// Everything durable, rendered as text, for leak inspection.
  String dump() => rows.values
      .map(
        (c) =>
            '${c.reservationRef}|${c.acknowledgedOffset}|'
            '${c.tenantId}|${c.principalId}',
      )
      .join('\n');
}

class _FakeTransport implements FileReservationTransport {
  int issued = 0;
  final issuedUrls = <String>[];
  String? denyReacquire;
  bool failConfirmOffline = false;

  FileReservationGrant _grant(int offset) {
    issued += 1;
    final url = 'https://storage.test/upload/sign/x?token=secret-$issued';
    issuedUrls.add(url);
    return FileReservationGrant(
      reservationRef: _ref,
      offset: offset,
      capability: FileUploadCapability(
        uri: Uri.parse(url),
        expiresAt: DateTime.now().add(const Duration(minutes: 10)),
      ),
    );
  }

  @override
  Future<FileReservationGrant> reserve(FileReservationRequest r) async =>
      _grant(0);

  @override
  Future<FileReservationGrant> reacquire(String ref, int offset) async {
    if (denyReacquire != null) throw FileTransportDenial(denyReacquire!);
    return _grant(offset);
  }

  @override
  Future<String> confirm(String ref, int bytes, String checksum) async {
    if (failConfirmOffline) throw StateError('offline');
    return 'file-1';
  }
}

class _FakeTransfer implements FileByteTransfer {
  final seen = <Uri>[];
  bool failOnce = false;
  @override
  Future<void> put(FileUploadCapability c, Uint8List b, String t) async {
    seen.add(c.uri);
    if (failOnce) {
      failOnce = false;
      throw FileTransferFailed(null);
    }
  }
}

void main() {
  late _MemoryCheckpoints store;
  late _FakeTransport transport;
  late _FakeTransfer transfer;
  final payload = FileUploadPayload(
    bytes: Uint8List.fromList(List<int>.filled(64, 7)),
    contentType: 'application/pdf',
  );

  FileUploadClient client([FileUploadPrincipal principal = _principal]) =>
      FileUploadClient(
        transport: transport,
        transfer: transfer,
        checkpoints: store,
        principal: principal,
      );

  setUp(() {
    store = _MemoryCheckpoints();
    transport = _FakeTransport();
    transfer = _FakeTransfer();
  });

  Future<FileUploadOutcome> upload() => client().upload(
    purpose: 'document',
    scopeRef: 's-1',
    intentId: 'i-1',
    payload: payload,
  );

  test(
    'a completed upload ends quarantined and leaves no durable state',
    () async {
      final outcome = await upload();
      expect(outcome, isA<FileUploadQuarantined>());
      expect(store.rows, isEmpty);
    },
  );

  test(
    'process death mid-upload persists only the opaque ref and offset',
    () async {
      transport.failConfirmOffline = true;
      await expectLater(upload(), throwsStateError);
      final dump = store.dump();
      expect(store.rows.keys, [_ref]);
      for (final url in transport.issuedUrls) {
        expect(dump.contains(url), isFalse);
      }
      expect(dump.contains('token'), isFalse);
      expect(dump.contains('https'), isFalse);
    },
  );

  test('restart resumes from only the ref with a FRESH capability', () async {
    transfer.failOnce = true;
    await expectLater(upload(), throwsA(isA<FileTransferFailed>()));
    expect(store.rows[_ref]!.acknowledgedOffset, 0);
    final outcome = await client().resume(_ref, payload);
    expect(outcome, isA<FileUploadQuarantined>());
    expect(transfer.seen, hasLength(2));
    expect(transfer.seen.first, isNot(transfer.seen.last));
  });

  test(
    'an acknowledged full offset resumes straight to confirm (no re-PUT)',
    () async {
      transport.failConfirmOffline = true;
      await expectLater(upload(), throwsStateError);
      expect(store.rows[_ref]!.acknowledgedOffset, payload.bytes.length);
      transport.failConfirmOffline = false;
      final outcome = await client().resume(_ref, payload);
      expect(outcome, isA<FileUploadQuarantined>());
      expect(transfer.seen, hasLength(1));
    },
  );

  test('a typed denial on reacquire purges the checkpoint', () async {
    transfer.failOnce = true;
    await expectLater(upload(), throwsA(isA<FileTransferFailed>()));
    transport.denyReacquire = 'FILE.RESERVATION.INVALID';
    final outcome = await client().resume(_ref, payload);
    expect((outcome as FileUploadDenied).code, 'FILE.RESERVATION.INVALID');
    expect(store.rows, isEmpty);
  });

  test('a principal switch cannot resume another principal\'s ref', () async {
    transfer.failOnce = true;
    await expectLater(upload(), throwsA(isA<FileTransferFailed>()));
    const other = FileUploadPrincipal(tenantId: 't-1', principalId: 'u-2');
    final outcome = await client(other).resume(_ref, payload);
    expect((outcome as FileUploadDenied).code, 'FILE.PRINCIPAL.CHANGED');
    expect(store.rows, isEmpty);
    expect(transport.issued, 1);
  });

  test('capability and grant never render their secret', () {
    final cap = FileUploadCapability(
      uri: Uri.parse('https://storage.test/x?token=secret'),
      expiresAt: DateTime(2030),
    );
    expect(cap.toString().contains('secret'), isFalse);
    expect(
      FileReservationGrant(
        reservationRef: _ref,
        capability: cap,
        offset: 0,
      ).toString().contains('secret'),
      isFalse,
    );
    expect(FileTransferFailed(403).toString().contains('http'), isFalse);
  });
}
