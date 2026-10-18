import 'package:brightpath/core/services/file_upload_checkpoint.dart';
import 'package:flutter_test/flutter_test.dart';

/// INV-STORAGE-005: durable queue state carries opaque identifiers and
/// acknowledged progress; the presigned capability is transient.
void main() {
  const reserved = FileUploadCheckpoint(
    reservationId: 'reservation-1',
    category: 'chat_attachment',
    fileName: 'a.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 4,
    uploadUrl: 'https://storage.example.test/bearer',
    uploadUrlExpiresAt: 9999999999999,
  );

  test('the durable projection never contains the capability or a path', () {
    final patch = reserved.toReservationPatch();
    expect(patch['uploadReservationId'], 'reservation-1');
    expect(patch['uploadPutAcknowledged'], isFalse);
    expect(patch.containsKey('uploadUrl'), isFalse);
    expect(patch.containsKey('uploadUrlExpiresAt'), isFalse);
    expect(patch.containsKey('uploadedPath'), isFalse);
    expect(reserved.toUploadedPatch()['uploadPutAcknowledged'], isTrue);
  });

  test('a row restored from the projection has no capability', () {
    final restored =
        FileUploadCheckpoint.fromData(reserved.toReservationPatch());
    expect(restored, isNotNull);
    expect(restored!.reservationId, 'reservation-1');
    expect(restored.path, isNull);
    expect(restored.uploadUrl, isNull);
    expect(restored.hasUsableUploadUrl(0), isFalse);
    expect(reserved.hasUsableUploadUrl(0), isTrue);
  });

  test('legacy rows keep confirming by path and keep their ack rule', () {
    final legacy = FileUploadCheckpoint.fromData(const {
      'uploadedPath': 'tenant/legacy.jpg',
      'uploadCategory': 'avatar',
      'uploadFileName': 'legacy.jpg',
      'uploadMimeType': 'image/jpeg',
      'uploadSizeBytes': 9,
      'uploadUrl': 'https://storage.example.test/legacy-bearer',
    });
    expect(legacy!.path, 'tenant/legacy.jpg');
    expect(legacy.reservationId, isNull);
    // Read for its own replay, but never written back.
    expect(legacy.uploadUrl, 'https://storage.example.test/legacy-bearer');
    expect(legacy.toReservationPatch()['uploadedPath'], 'tenant/legacy.jpg');
    expect(legacy.toReservationPatch().containsKey('uploadUrl'), isFalse);
    expect(
      FileUploadCheckpoint.putWasAcknowledged(const {'uploadUrl': 'x'}),
      isFalse,
    );
    expect(
      FileUploadCheckpoint.putWasAcknowledged(const {'uploadedPath': 'p'}),
      isTrue,
    );
    expect(
      FileUploadCheckpoint.putWasAcknowledged(
        const {'uploadPutAcknowledged': false},
      ),
      isFalse,
    );
  });

  test('a row without any identifier is not a checkpoint', () {
    expect(
      FileUploadCheckpoint.fromData(const {
        'uploadCategory': 'avatar',
        'uploadFileName': 'x',
        'uploadMimeType': 'image/jpeg',
        'uploadSizeBytes': 1,
      }),
      isNull,
    );
  });
}
