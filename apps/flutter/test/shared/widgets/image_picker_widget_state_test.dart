import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/shared/widgets/image_picker_widget_state.dart';

void main() {
  group('PickUploadStatus enum', () {
    test('has the expected 6 values in order', () {
      expect(PickUploadStatus.values, [
        PickUploadStatus.idle,
        PickUploadStatus.picking,
        PickUploadStatus.uploading,
        PickUploadStatus.queued,
        PickUploadStatus.done,
        PickUploadStatus.error,
      ]);
    });
  });

  group('PickUploadState', () {
    test('default state is idle with no fraction/url/error', () {
      const state = PickUploadState();
      expect(state.status, PickUploadStatus.idle);
      expect(state.uploadFraction, 0);
      expect(state.resultUrl, isNull);
      expect(state.errorMessage, isNull);
    });

    test('isIdle reflects status', () {
      const state = PickUploadState();
      expect(state.isIdle, isTrue);
      expect(state.isUploading, isFalse);
      expect(state.isQueued, isFalse);
      expect(state.isDone, isFalse);
      expect(state.isError, isFalse);
    });

    test('queued state blocks a second pick', () {
      const state = PickUploadState(status: PickUploadStatus.queued);
      expect(state.isQueued, isTrue);
      expect(state.blocksNewPick, isTrue);
    });

    test('isUploading is true only for uploading status', () {
      const state = PickUploadState(
        status: PickUploadStatus.uploading,
        uploadFraction: 0.42,
      );
      expect(state.isUploading, isTrue);
      expect(state.isIdle, isFalse);
      expect(state.uploadFraction, 0.42);
    });

    test('isDone is true only for done status', () {
      const state = PickUploadState(
        status: PickUploadStatus.done,
        resultUrl: 'https://example.com/image.png',
      );
      expect(state.isDone, isTrue);
      expect(state.resultUrl, 'https://example.com/image.png');
    });

    test('isError is true only for error status', () {
      const state = PickUploadState(
        status: PickUploadStatus.error,
        errorMessage: 'Upload failed',
      );
      expect(state.isError, isTrue);
      expect(state.errorMessage, 'Upload failed');
    });

    test('copyWith preserves fields when overrides are null', () {
      const original = PickUploadState(
        status: PickUploadStatus.uploading,
        uploadFraction: 0.5,
        resultUrl: 'foo',
        errorMessage: 'bar',
      );
      final copy = original.copyWith();
      expect(copy.status, original.status);
      expect(copy.uploadFraction, original.uploadFraction);
      expect(copy.resultUrl, original.resultUrl);
      expect(copy.errorMessage, original.errorMessage);
    });

    test('copyWith overrides individual fields', () {
      const original = PickUploadState();
      final updated = original.copyWith(
        status: PickUploadStatus.done,
        resultUrl: 'https://r/u',
      );
      expect(updated.status, PickUploadStatus.done);
      expect(updated.resultUrl, 'https://r/u');
      expect(updated.uploadFraction, 0); // preserved
      expect(updated.errorMessage, isNull); // preserved
    });

    test('copyWith allows transitioning idle → picking → uploading → done', () {
      const idle = PickUploadState();
      final picking = idle.copyWith(status: PickUploadStatus.picking);
      final uploading = picking.copyWith(
        status: PickUploadStatus.uploading,
        uploadFraction: 0.25,
      );
      final done = uploading.copyWith(
        status: PickUploadStatus.done,
        uploadFraction: 1.0,
        resultUrl: 'https://r/u',
      );
      expect(picking.status, PickUploadStatus.picking);
      expect(uploading.uploadFraction, 0.25);
      expect(done.isDone, isTrue);
    });
  });
}
