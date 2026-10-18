import 'package:brightpath/core/api/strict_data_list.dart';
import 'package:test/test.dart';

void main() {
  test('accepts bare and backend-enveloped JSON lists', () {
    expect(parseStrictDataList(<Object?>[], responseName: 'Rows'), isEmpty);
    expect(
      parseStrictDataList(
        <String, Object?>{
          'data': [
            <String, Object?>{'id': 'one'},
          ],
        },
        responseName: 'Rows',
      ).single['id'],
      'one',
    );
  });

  test('malformed success bodies never become authoritative empty lists', () {
    expect(
      () => parseStrictDataList('wrong', responseName: 'Rows'),
      throwsFormatException,
    );
    expect(
      () => parseStrictDataList(
        <Object?>[
          <String, Object?>{'id': 'one'},
          'bad-row',
        ],
        responseName: 'Rows',
      ),
      throwsFormatException,
    );
  });
}
