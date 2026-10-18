import 'package:brightpath/features/payments/domain/mpesa_phone.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('normalizes portal-supported Kenyan national number forms', () {
    for (final value in const [
      '0712345678',
      '0712 345 678',
      '712345678',
      '254712345678',
    ]) {
      expect(normalizeKenyanMpesaPhone(value), '254712345678');
    }
  });

  test('also accepts a conventional plus prefix and rejects bad lengths', () {
    expect(
      normalizeKenyanMpesaPhone('+254 712 345 678'),
      '254712345678',
    );
    expect(normalizeKenyanMpesaPhone('07123'), isNull);
    expect(normalizeKenyanMpesaPhone('not a phone'), isNull);
  });
}
