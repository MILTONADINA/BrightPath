import 'package:brightpath/core/services/file_upload_models.dart';
import 'package:brightpath/shared/widgets/image_picker_upload_failure.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('unexpected staging failure exits the uploading state', () {
    final state = pickUploadFailureState(StateError('owner unavailable'));
    expect(state.isError, isTrue);
    expect(state.blocksNewPick, isFalse);
  });

  test('queued failure preserves its actual recovery reason', () {
    const reason = 'Account changed — upload remains queued for its owner.';
    final state = pickUploadFailureState(
      const FileUploadOfflineException(reason),
    );
    expect(state.isQueued, isTrue);
    expect(state.errorMessage, reason);
  });
}
