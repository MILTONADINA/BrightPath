import 'package:brightpath/core/validation/sync_text_constraints.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('sync text validators accept exact boundaries', () {
    expect(
      validateBoundedSyncText(
        ''.padRight(syncLongTextMaxLength, 'x'),
        maxLength: syncLongTextMaxLength,
      ),
      isNull,
    );
    expect(
      validateBoundedSyncText(
        ''.padRight(securityCheckpointMaxLength, 'x'),
        maxLength: securityCheckpointMaxLength,
        requiredMessage: 'required',
      ),
      isNull,
    );
  });

  test('sync text validators reject one character beyond each boundary', () {
    expect(
      validateBoundedSyncText(
        ''.padRight(syncLongTextMaxLength + 1, 'x'),
        maxLength: syncLongTextMaxLength,
      ),
      'Maximum 2000 characters',
    );
    expect(
      validateBoundedSyncText(
        ''.padRight(securityCheckpointMaxLength + 1, 'x'),
        maxLength: securityCheckpointMaxLength,
      ),
      'Maximum 255 characters',
    );
  });

  test('optional empty text remains valid while required text is rejected', () {
    expect(
      validateBoundedSyncText('', maxLength: syncLongTextMaxLength),
      isNull,
    );
    expect(
      validateBoundedSyncText(
        '   ',
        maxLength: securityCheckpointMaxLength,
        requiredMessage: 'Checkpoint is required',
      ),
      'Checkpoint is required',
    );
  });
}
