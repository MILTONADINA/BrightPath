// [BP-OFFLINE-CONFLICT-001] FR-020: the generic conflict modes are retired.
// Only the decoder of old stored values may name them.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _decoder = 'lib/core/offline/conflict_resolution_codec.dart';

final _retired = RegExp('lastWriteWins|serverWins|clientWins');

void main() {
  test('AC1: no production file names a retired mode except the decoder', () {
    final files = Directory('lib')
        .listSync(recursive: true)
        .whereType<File>()
        .where((f) => f.path.endsWith('.dart'))
        .toList();
    expect(files.length, greaterThan(500), reason: 'the census must see lib/');

    final naming = [
      for (final file in files)
        if (_retired.hasMatch(file.readAsStringSync())) file.path,
    ]..sort();

    expect(naming, [_decoder]);
  });
}
