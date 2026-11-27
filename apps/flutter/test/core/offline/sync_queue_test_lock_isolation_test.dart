// Guard: no test builds a SyncQueueManager on the host-shared lock file.
//
// The production default lock is an OS file lock on
// `$TMPDIR/brightpath_sync_queue.lock`, shared by every test process of every
// clone on the machine. Tests must pass a lock (normally through
// test/helpers/isolated_sync_queue.dart) so they cannot contend through it.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

final _construction = RegExp(r'(?<![\w.])SyncQueueManager\(');
final _subclass = RegExp(r'class\s+\w+\s+extends\s+SyncQueueManager\b');
final _lockArgument = RegExp(r'\block\s*:');

/// The argument list of the call whose `(` ends at [open].
String _arguments(String source, int open) {
  var depth = 1;
  var i = open;
  while (depth > 0 && i < source.length) {
    final c = source[i++];
    if (c == '(') depth++;
    if (c == ')') depth--;
  }
  return source.substring(open, i);
}

/// The body of the class declaration starting at [start].
String _classBody(String source, int start) {
  final open = source.indexOf('{', start);
  var depth = 1;
  var i = open + 1;
  while (depth > 0 && i < source.length) {
    final c = source[i++];
    if (c == '{') depth++;
    if (c == '}') depth--;
  }
  return source.substring(start, i);
}

void main() {
  test(
    'every SyncQueueManager built under test/ passes an isolated lock '
    '(no fallback to the host-shared lock file)',
    () {
      final offenders = <String>[];
      final files = Directory('test')
          .listSync(recursive: true)
          .whereType<File>()
          .where((f) => f.path.endsWith('.dart'));
      for (final file in files) {
        final source = file.readAsStringSync();
        for (final m in _construction.allMatches(source)) {
          if (!_lockArgument.hasMatch(_arguments(source, m.end))) {
            final line = '\n'.allMatches(source.substring(0, m.start)).length;
            offenders.add('${file.path}:${line + 1}');
          }
        }
        for (final m in _subclass.allMatches(source)) {
          if (!_classBody(source, m.start).contains('super(lock:')) {
            offenders.add('${file.path}: ${m.group(0)}');
          }
        }
      }
      expect(offenders, isEmpty);
    },
  );
}
