// ADR-012 7.1, criterion AC4 for the legacy queue: the sign-out purge removes
// only the operations the count saw. One queued afterwards (during the prompt
// or the remote sign-out calls) stays with its owner.
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_custody_test_support.dart';

/// Runs [during] while the remote logout is in flight.
class _BusyPort implements NativeLogoutPort {
  Future<void> Function() during = () async {};

  @override
  Future<bool> bindCurrentSession() async => false;

  @override
  Future<RevocationAck> logoutCurrentSession() async {
    await during();
    return RevocationAck.acknowledged;
  }

  @override
  Future<RevocationAck> revokeWithCapability(String capability) async =>
      RevocationAck.acknowledged;
}

Future<List<String>> _queued(SignOutRig rig) async {
  await rig.queue.init();
  return [for (final operation in rig.queue.all) operation.id]..sort();
}

void main() {
  test(
      'ADR-012 7.1 intent custody AC4: an operation queued after the count is '
      'not covered by the confirmation and survives', () async {
    final rig = await SignOutRig.create();
    await rig.queue.enqueueBatch([
      legacyOp('counted'),
      legacyOp('settled').copyWith(status: SyncStatus.committed),
      legacyOp('other', user: 'teacher-b'),
    ]);

    final result = await rig.signOut(
      confirm: (_) async {
        await rig.queue.enqueueBatch([legacyOp('late')]);
        return true;
      },
    );

    expect(result.discardedUnsynced, isTrue);
    expect(await _queued(rig), ['late', 'other']);
  });

  test(
      'ADR-012 7.1 intent custody AC4: an operation queued during the remote '
      'sign-out calls survives a sign-out that showed no prompt', () async {
    final port = _BusyPort();
    final rig = await SignOutRig.create(port: port);
    port.during = () => rig.queue.enqueueBatch([legacyOp('late')]);
    var prompted = false;

    await rig.signOut(
      confirm: (_) async {
        prompted = true;
        return true;
      },
    );

    expect(prompted, isFalse);
    expect(await _queued(rig), ['late']);
  });
}
