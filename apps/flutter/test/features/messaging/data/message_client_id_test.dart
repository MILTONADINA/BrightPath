import 'package:brightpath/features/messaging/data/message_client_id.dart';
import 'package:test/test.dart';

void main() {
  test('message idempotency keys are independent UUIDs', () {
    final ids = List.generate(100, (_) => newMessageClientId());
    final uuidV4 = RegExp(
      r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
    );

    expect(ids.toSet(), hasLength(ids.length));
    expect(ids, everyElement(matches(uuidV4)));
    expect(ids, everyElement(hasLength(36)));
  });
}
