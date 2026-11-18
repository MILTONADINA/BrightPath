import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:pointycastle/export.dart';

/// AES-256-GCM sealing for offline conduct drafts (FR-018).
///
/// The additional authenticated data binds every ciphertext to its exact
/// principal/tenant/school partition, draft and intent, so a ciphertext moved
/// into another partition (or re-labelled) fails to open instead of leaking.
class ConductDraftCipher {
  ConductDraftCipher({Random? random}) : _random = random ?? Random.secure();

  static const int keyBytes = 32;
  static const int _nonceBytes = 12;
  static const int _tagBits = 128;

  final Random _random;

  Uint8List newKey() => _randomBytes(keyBytes);

  Uint8List seal({
    required Uint8List key,
    required String aad,
    required String plaintext,
  }) {
    final nonce = _randomBytes(_nonceBytes);
    final cipher = _cipher(
      forEncryption: true,
      key: key,
      nonce: nonce,
      aad: aad,
    );
    final body = cipher.process(Uint8List.fromList(utf8.encode(plaintext)));
    return Uint8List.fromList([...nonce, ...body]);
  }

  /// Returns null when the key, AAD or ciphertext does not authenticate.
  String? open({
    required Uint8List key,
    required String aad,
    required Uint8List sealed,
  }) {
    if (sealed.length <= _nonceBytes + _tagBits ~/ 8) return null;
    final nonce = Uint8List.sublistView(sealed, 0, _nonceBytes);
    final body = Uint8List.sublistView(sealed, _nonceBytes);
    try {
      final cipher = _cipher(
        forEncryption: false,
        key: key,
        nonce: nonce,
        aad: aad,
      );
      return utf8.decode(cipher.process(body));
    } on InvalidCipherTextException {
      return null;
    } on FormatException {
      return null;
    }
  }

  GCMBlockCipher _cipher({
    required bool forEncryption,
    required Uint8List key,
    required Uint8List nonce,
    required String aad,
  }) {
    final cipher = GCMBlockCipher(AESEngine())
      ..init(
        forEncryption,
        AEADParameters(
          KeyParameter(key),
          _tagBits,
          nonce,
          Uint8List.fromList(utf8.encode(aad)),
        ),
      );
    return cipher;
  }

  Uint8List _randomBytes(int length) => Uint8List.fromList(
        List<int>.generate(length, (_) => _random.nextInt(256)),
      );
}
