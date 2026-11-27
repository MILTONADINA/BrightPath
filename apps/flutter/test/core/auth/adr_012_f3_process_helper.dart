// ADR-012 F3 cross-process helper entrypoint. Not discovered as a test (no
// `_test` suffix): adr_012_f3_cross_process_file_lock_test.dart spawns it with
// Process.start (`flutter test <this file>`), so every copy is a SEPARATE OS
// process with its own isolate name server and its own process-wide mutex.
// The only thing the copies share is the app-support directory (secure-storage
// stand-in and lock file) and the one loopback provider fake of the parent.
import 'dart:io';

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:flutter_test/flutter_test.dart';

import 'adr_012_f3_support.dart';

const _dir = String.fromEnvironment('BP_F3_DIR');
const _name = String.fromEnvironment('BP_F3_NAME');
const _port = int.fromEnvironment('BP_F3_PORT');

void main() {
  test(
    'ADR-012 F3 cross-process helper: one refresh behind the go barrier',
    () async {
      if (_dir.isEmpty || _name.isEmpty || _port == 0) {
        throw StateError('spawned only by the F3 cross-process test');
      }
      final authority = backgroundAuthority(
        storagePath: '$_dir/keychain.json',
        lockPath: '$_dir/native_session.lock',
        mutexName: 'bp.test.f3proc.$pid',
        providerPort: _port,
      );
      await File('$_dir/ready-$_name').writeAsString('$pid', flush: true);
      final go = File('$_dir/go');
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
      await File('$_dir/result-$_name').writeAsString(result, flush: true);
    },
    timeout: const Timeout(Duration(minutes: 5)),
  );
}
