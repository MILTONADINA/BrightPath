// Credited client proofs for BP-FILE-REVOCATION-BOUNDARY-001 and
// BP-FILE-TRANSFER-001 (feature 26). One title per row.
// TransferCapability/TransferCheckpoint/deliveredBytesNotice are not yet wired
// into production (the live checkpoint now persists no capability, but those
// helpers are unused and no screen shows the notice), so those rows are
// NOT_PROVEN.
import 'dart:io';

import 'package:brightpath/core/api/file_transfer_capability.dart';
import 'package:brightpath/core/services/file_upload_outbox.dart';
import 'package:brightpath/core/services/file_upload_protocol.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path/path.dart' as p;

const _signed = 'https://x.supabase.co/storage/v1/object/sign/b/f.pdf?token=a1b2c3';

void main() {
  group('BP-FILE-REVOCATION-BOUNDARY-001 client', () {
    test(
      'BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN: client helper TransferCapability is unwired in production; a direct capability is bounded by its expiry alone and is never printed or serialised',
      () {
        final cap = TransferCapability(
          url: _signed,
          expiresAt: DateTime.utc(2026, 11, 12, 10, 5),
        );
        expect(cap.usableAt(DateTime.utc(2026, 11, 12, 10, 4, 59)), isTrue);
        expect(cap.usableAt(DateTime.utc(2026, 11, 12, 10, 5)), isFalse);
        expect(cap.toString(), isNot(contains('token')));
        expect(cap.toString(), isNot(contains('supabase')));
      },
    );

    test(
      'BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN: deliveredBytesNotice is shown in no screen; the copy states the irreversible boundary and never claims recall or instant revocation',
      () {
        final copy = deliveredBytesNotice('10:02');
        expect(
          copy,
          'This file was shared at 10:02; copies already downloaded cannot be recalled.',
        );
        expect(copy.toLowerCase(), isNot(contains('revoked immediately')));
        expect(copy, contains('cannot be recalled'));
      },
    );
  });

  group('BP-FILE-TRANSFER-001 client', () {
    test(
      'BP-FILE-TRANSFER-001 FR-012 NOT_PROVEN: client queue now persists no uploadUrl; helper-only: the persistable checkpoint drops every authority-bearing key and refuses a URL or path as its reference',
      () {
        final ok = TransferCheckpoint.fromJson({
          'reservationRef': 'resv_abcdefgh',
          'acknowledgedOffset': 0,
          'totalBytes': 100,
          'uploadUrl': _signed,
          'bucketPath': 'tenant/doc/x.pdf',
        });
        expect(ok, isNotNull);
        final persisted = ok!.toJson().toString();
        expect(persisted, isNot(contains('token')));
        expect(persisted, isNot(contains('bucketPath')));
        expect(persisted, isNot(contains('supabase')));
        for (final bad in [_signed, 'tenant/doc/x.pdf', 'a.b.c', 'short']) {
          expect(
            TransferCheckpoint.fromJson({
              'reservationRef': bad,
              'acknowledgedOffset': 0,
              'totalBytes': 10,
            }),
            isNull,
            reason: bad,
          );
        }
      },
    );

    test(
      'BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN: client queue now persists no uploadUrl; helper-only: an impossible offset or a client claim never advances the checkpoint and a swapped reference never resumes',
      () {
        final c = TransferCheckpoint.fromJson({
          'reservationRef': 'resv_abcdefgh',
          'acknowledgedOffset': 40,
          'totalBytes': 100,
        })!;
        expect(c.acknowledge(offset: 40, length: 20, serverAcknowledged: false), isNull);
        expect(c.acknowledge(offset: 0, length: 20, serverAcknowledged: true), isNull);
        expect(c.acknowledge(offset: 40, length: 70, serverAcknowledged: true), isNull);
        expect(c.acknowledge(offset: 40, length: 20, serverAcknowledged: true)!.acknowledgedOffset, 60);
        expect(
          TransferCheckpoint.fromJson({
            'reservationRef': 'resv_abcdefgh',
            'acknowledgedOffset': 101,
            'totalBytes': 100,
          }),
          isNull,
        );
      },
    );

    test(
      'BP-FILE-TRANSFER-001 FR-014: one PUT acknowledgement is not resumability: a reservation without an acknowledged PUT is unconfirmed',
      () {
        // The real durable upload checkpoint treats a reservation without an
        // acknowledged PUT as unconfirmed: it must probe before any new PUT.
        expect(FileUploadCheckpoint.putWasAcknowledged({'uploadUrl': 'u', 'uploadPutAcknowledged': false}), isFalse);
        expect(FileUploadCheckpoint.putWasAcknowledged({'uploadUrl': 'u', 'uploadPutAcknowledged': true}), isTrue);
      },
    );

    test(
      'BP-FILE-TRANSFER-001 FR-015: cleanup deletes only staged bytes inside the app-owned outbox and never a legacy picker path',
      () async {
        final root = await Directory.systemTemp.createTemp('bp_outbox_');
        addTearDown(() => root.delete(recursive: true));
        final outbox = FileUploadOutbox(directory: () async => Directory(p.join(root.path, 'upload_outbox')));
        final source = File(p.join(root.path, 'picker.pdf'))..writeAsBytesSync([1, 2, 3]);
        final staged = await outbox.stage(source);
        expect(staged.existsSync(), isTrue);
        await outbox.deleteIfOwned(source.path);
        expect(source.existsSync(), isTrue, reason: 'legacy picker file is untouched');
        await outbox.deleteIfOwned(staged.path);
        expect(staged.existsSync(), isFalse);
        await outbox.deleteIfOwned(null);
      },
    );

    test(
      'BP-FILE-TRANSFER-001 US-26.6 NOT_PROVEN: client queue now persists no uploadUrl; helper-only: capability expiry, non-recall copy and the reserve-confirm checkpoint all hold together',
      () {
        final cap = TransferCapability(url: _signed, expiresAt: DateTime.utc(2026, 1, 1, 0, 0, 30));
        expect(cap.usableAt(DateTime.utc(2026, 1, 1, 0, 0, 31)), isFalse);
        expect(deliveredBytesNotice('09:00'), contains('cannot be recalled'));
        final c = TransferCheckpoint.fromJson({
          'reservationRef': 'resv_12345678',
          'acknowledgedOffset': 0,
          'totalBytes': 10,
        })!;
        expect(c.eligibleToRequestConfirmation, isFalse);
        expect(c.toJson().keys, {'reservationRef', 'acknowledgedOffset', 'totalBytes'});
      },
    );
  });
}
