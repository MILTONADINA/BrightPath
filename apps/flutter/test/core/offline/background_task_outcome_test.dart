import 'package:brightpath/core/offline/background_task_outcome.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('reports success only when the background action completes', () async {
    expect(await reportBackgroundTaskOutcome(() async {}), isTrue);
  });

  test('reports a credential/read failure instead of swallowing it', () async {
    Object? reported;
    final result = await reportBackgroundTaskOutcome(
      () async => throw StateError('credentials unavailable'),
      onError: (error) => reported = error,
    );

    expect(result, isFalse);
    expect(reported, isA<StateError>());
  });
}
