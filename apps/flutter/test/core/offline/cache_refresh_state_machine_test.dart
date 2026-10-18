import 'package:flutter_test/flutter_test.dart';

import 'cache_refresh_state_machine_model.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('seeded real-caller cache state machine', () {
    test('D1/P1 complete clinic refresh prunes a soft deletion', () async {
      await proveD1(1101);
    });

    test('D2/P2/P4 clinic logical scopes do not collide', () async {
      await proveD2(2202);
    });

    test('D3/P5 additive realtime writes preserve an in-flight load', () async {
      await proveD3(3303);
    });

    test('D4/P6 restored outliers cannot terminate bridge backfill', () async {
      await proveD4(4404);
    });

    test('D5/P9 stale attendance refresh preserves a queued roster', () async {
      await proveD5(5505);
    });

    test('D6/P10 a partial attendance commit replays from its server anchor',
        () async {
      await proveD6(6606);
    });

    test('D7/P11 endpoint throttles do not cross replay handlers', () async {
      await proveD7(7707);
    });

    test('D8/P12 connectivity backoff bounds requests and preserves replay',
        () async {
      await proveD8(8808);
    });

    test('P1-P9 hold for 200 sequences of 32 generated operations', () async {
      await runRandomStateMachineBudget();
    }, timeout: const Timeout(Duration(seconds: 55)),);
  });
}
