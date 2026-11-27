// ADR-012 F3 (INV-SEC-025): single flight across PROCESSES.
//
// The isolate mutex is per process (IsolateNameServer is process-local), so
// between two OS processes the only serializer is the exclusive OS file lock
// NativeSessionLock takes on the shared app-support lock file. This test
// spawns two real processes (Process.start of adr_012_f3_process_helper.dart)
// that share one app-support directory and one provider fake with refresh-
// token reuse interval 0, releases them together, and fails on any reuse
// revocation or on a refresh that read the entry outside the lock.
// Mutation: remove the FileLock.blockingExclusive line and both processes
// present rt-0, so the provider revokes the family.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter_test/flutter_test.dart';

import 'adr_012_f3_support.dart';

const _helper = 'test/core/auth/adr_012_f3_process_helper.dart';
const _names = ['engine-a', 'engine-b'];

String _flutter() {
  final root = Platform.environment['FLUTTER_ROOT'];
  return root == null || root.isEmpty ? 'flutter' : '$root/bin/flutter';
}

Future<void> _waitFor(bool Function() ready, String Function() what) async {
  final deadline = DateTime.now().add(const Duration(minutes: 4));
  while (!ready()) {
    if (DateTime.now().isAfter(deadline)) {
      throw StateError('timed out: ${what()}');
    }
    await Future<void>.delayed(const Duration(milliseconds: 50));
  }
}

void main() {
  late Directory appSupport;
  late ReuseDetectingProvider provider;
  final spawned = <Process>[];

  setUp(() async {
    appSupport = await Directory.systemTemp.createTemp('bp-f3-proc-');
    provider = await ReuseDetectingProvider.start(seedRefresh: 'rt-0');
    await File('${appSupport.path}/keychain.json').writeAsString(
      jsonEncode({f3Key: seededEntry('rt-0', 'gen-A')}),
    );
  });

  tearDown(() async {
    for (final p in spawned) {
      p.kill();
    }
    spawned.clear();
    await provider.close();
    await appSupport.delete(recursive: true);
  });

  test(
    'F3 INV-SEC-025 two processes refresh together over one app-support '
    'directory: the OS file lock serializes them, the waiter re-reads the '
    'rotated entry under the lock, no reuse revocation, generation kept',
    () async {
      final dir = appSupport.path;
      final logs = <String, StringBuffer>{};
      final exits = <Future<int>>[];
      for (final name in _names) {
        final p = await Process.start(_flutter(), [
          'test',
          '--no-pub',
          '--dart-define=BP_F3_DIR=$dir',
          '--dart-define=BP_F3_NAME=$name',
          '--dart-define=BP_F3_PORT=${provider.port}',
          _helper,
        ]);
        spawned.add(p);
        final log = logs[name] = StringBuffer();
        p.stdout.transform(utf8.decoder).listen(log.write);
        p.stderr.transform(utf8.decoder).listen(log.write);
        exits.add(p.exitCode);
        // Start the next process only once this one is parked at the go
        // barrier: concurrent `flutter test` builds of one project race on
        // build/native_assets. The race under test starts at the barrier.
        await _waitFor(
          () => File('$dir/ready-$name').existsSync(),
          () => 'helper $name ready: $logs',
        );
      }
      final pids = {
        for (final n in _names) File('$dir/ready-$n').readAsStringSync(),
      };
      expect(pids, hasLength(2), reason: 'two distinct OS processes');
      expect(pids, isNot(contains('$pid')));
      await File('$dir/go').writeAsString('go', flush: true);
      final codes = await Future.wait(exits);
      expect(codes, [0, 0], reason: logs.toString());

      final results = {
        for (final n in _names) File('$dir/result-$n').readAsStringSync(),
      };
      expect(
        provider.reuseRevocations,
        0,
        reason: 'a refresh read the entry outside the lock',
      );
      expect(
        provider.rotations,
        2,
        reason: 'one rotation per stored token, never a spent one',
      );
      expect(results, {'at-1-REUSABLE', 'at-2-REUSABLE'});
      final entry = (jsonDecode(
        File('$dir/keychain.json').readAsStringSync(),
      ) as Map)[f3Key] as String;
      expect(persistedRefreshToken(entry), 'rt-2');
      expect(sessionGeneration(entry), 'gen-A');
      expect(carriesReusableAccessToken(entry), isFalse);
      expect(File('$dir/native_session.lock').existsSync(), isTrue);
    },
    timeout: const Timeout(Duration(minutes: 8)),
  );
}
