// ADR-012 F3 cross-process helper entrypoint. Not discovered as a test (no
// `_test` suffix): adr_012_f3_cross_process_file_lock_test.dart compiles it to
// kernel once and starts it twice on the already-built test host
// (flutter_tester), so every copy is a SEPARATE OS process with its own
// isolate name server and its own process-wide mutex. The only thing the
// copies share is the app-support directory (secure-storage stand-in and lock
// file) and the one loopback provider fake of the parent.
//
// It is a plain `main`, not a `flutter test` file: a nested `flutter test`
// would re-run the project's native-assets build and briefly delete the
// build/native_assets libraries other tests of the parent run are loading.
import 'dart:io';

import 'package:brightpath/core/api/native_session_refresh.dart';

import 'adr_012_f3_support.dart';

Future<void> main() async {
  final env = Platform.environment;
  final dir = env['BP_F3_DIR'] ?? '';
  final name = env['BP_F3_NAME'] ?? '';
  final port = int.tryParse(env['BP_F3_PORT'] ?? '') ?? 0;
  if (dir.isEmpty || name.isEmpty || port == 0) {
    stderr.writeln('spawned only by the F3 cross-process test');
    exit(64);
  }
  try {
    final authority = backgroundAuthority(
      storagePath: '$dir/keychain.json',
      lockPath: '$dir/native_session.lock',
      mutexName: 'bp.test.f3proc.$pid',
      providerPort: port,
    );
    // Atomic publish: the parent polls for the file and then reads the pid,
    // so it must never see the file before its content.
    final ready = File('$dir/ready-$name.$pid.tmp');
    await ready.writeAsString('$pid', flush: true);
    await ready.rename('$dir/ready-$name');
    final go = File('$dir/go');
    final deadline = DateTime.now().add(const Duration(minutes: 4));
    while (!go.existsSync()) {
      if (DateTime.now().isAfter(deadline)) throw StateError('no go signal');
      await Future<void>.delayed(const Duration(milliseconds: 5));
    }
    String result;
    try {
      result = await authority.refresh() ?? 'null';
    } on SessionRefreshUnavailable {
      result = 'unavailable';
    }
    await File('$dir/result-$name').writeAsString(result, flush: true);
  } catch (error, stack) {
    stderr
      ..writeln('helper $name failed: $error')
      ..writeln(stack);
    exit(1);
  }
  exit(0);
}
