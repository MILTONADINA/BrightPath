import 'package:brightpath/core/offline/offline_read_fallback.dart';
import 'package:test/test.dart';

void main() {
  test('retains genuine local rows after a failed server read', () {
    expect(
      offlineRowsOrThrow(['queued'], StateError('offline'), StackTrace.current),
      ['queued'],
    );
  });

  test('an empty local list preserves the server failure', () {
    expect(
      () => offlineRowsOrThrow<Object>(
        const [],
        StateError('offline'),
        StackTrace.current,
      ),
      throwsStateError,
    );
  });
}
