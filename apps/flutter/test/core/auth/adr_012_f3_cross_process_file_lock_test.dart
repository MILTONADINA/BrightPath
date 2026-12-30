// ADR-012 F3 (INV-SEC-025): single flight across PROCESSES.
//
// The isolate mutex is per process (IsolateNameServer is process-local), so
// between two OS processes the only serializer is the exclusive OS file lock
// NativeSessionLock takes on the shared app-support lock file. This test
// spawns two real processes (adr_012_f3_process_helper.dart on the test host)
// that share one app-support directory and one provider fake with refresh-
// token reuse interval 0, releases them together, and fails on any reuse
// revocation or on a refresh that read the entry outside the lock.
// Mutation: remove the FileLock.blockingExclusive line and both processes
// present rt-0, so the provider revokes the family.
//
// The children are NOT nested `flutter test` runs: each of those re-runs the
// project's native-assets build, which briefly deletes
// build/native_assets/*/libsqlcipher.dylib while other tests of the parent
// run open SQLite. Instead the helper is compiled to kernel into a private
// temporary directory with the engine's own front end, and each child is the
// already-built test host (flutter_tester, the executable running this test)
// on that kernel. Nothing under the project's build/ directory is touched.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path/path.dart' as p;

import 'adr_012_f3_support.dart';

const _helper = 'test/core/auth/adr_012_f3_process_helper.dart';
const _names = ['engine-a', 'engine-b'];

String get _packageConfig =>
    p.join(Directory.current.path, '.dart_tool', 'package_config.json');

/// The test host running this file and the engine artifacts beside it.
String get _tester {
  final tester = Platform.resolvedExecutable;
  if (p.basenameWithoutExtension(tester) != 'flutter_tester') {
    throw StateError('run under `flutter test`, not $tester');
  }
  return tester;
}

/// Compiles the helper to kernel in [outDir] with the Flutter engine's front
/// end (no build/, no native-assets hook) and returns the .dill path.
Future<String> _compileHelper(String outDir) async {
  final engine = p.dirname(_tester);
  final artifacts = p.dirname(engine);
  final cache = p.dirname(p.dirname(artifacts));
  final dill = p.join(outDir, 'f3_helper.dill');
  final result = await Process.run(
    p.join(cache, 'dart-sdk', 'bin', 'dartaotruntime'),
    [
      p.join(engine, 'frontend_server_aot.dart.snapshot'),
      '--sdk-root',
      '${p.join(artifacts, 'common', 'flutter_patched_sdk')}/',
      '--target=flutter',
      '--no-print-incremental-dependencies',
      '--packages',
      _packageConfig,
      '--output-dill',
      dill,
      '--verbosity=error',
      p.join(Directory.current.path, _helper),
    ],
  );
  if (result.exitCode != 0 || !File(dill).existsSync()) {
    throw StateError('helper compile failed: ${result.stdout}${result.stderr}');
  }
  return dill;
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
  late Directory kernel;
  late ReuseDetectingProvider provider;
  final spawned = <Process>[];

  setUp(() async {
    appSupport = await Directory.systemTemp.createTemp('bp-f3-proc-');
    kernel = await Directory.systemTemp.createTemp('bp-f3-kernel-');
    provider = await ReuseDetectingProvider.start(seedRefresh: 'rt-0');
    await File('${appSupport.path}/keychain.json').writeAsString(
      jsonEncode({f3Key: seededEntry('rt-0', 'gen-A')}),
    );
  });

  tearDown(() async {
    for (final child in spawned) {
      child.kill();
    }
    spawned.clear();
    await provider.close();
    await appSupport.delete(recursive: true);
    await kernel.delete(recursive: true);
  });

  test(
    'F3 INV-SEC-025 two processes refresh together over one app-support '
    'directory: the OS file lock serializes them, the waiter re-reads the '
    'rotated entry under the lock, no reuse revocation, generation kept',
    () async {
      final dir = appSupport.path;
      final dill = await _compileHelper(kernel.path);
      final logs = <String, StringBuffer>{};
      final exits = <Future<int>>[];
      for (final name in _names) {
        final child = await Process.start(
          _tester,
          [
            '--disable-vm-service',
            '--enable-checked-mode',
            '--non-interactive',
            '--packages=$_packageConfig',
            dill,
          ],
          environment: {
            'BP_F3_DIR': dir,
            'BP_F3_NAME': name,
            'BP_F3_PORT': '${provider.port}',
          },
        );
        spawned.add(child);
        final log = logs[name] = StringBuffer();
        child.stdout.transform(utf8.decoder).listen(log.write);
        child.stderr.transform(utf8.decoder).listen(log.write);
        exits.add(child.exitCode);
      }
      // Both processes park at the go barrier; the race under test starts
      // only when both have built their authority and reported ready.
      for (final name in _names) {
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
