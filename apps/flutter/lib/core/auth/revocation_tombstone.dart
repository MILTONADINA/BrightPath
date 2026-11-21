import 'dart:convert';
import 'dart:io';

/// ADR-012 section 2 / 7.1: a pending-revocation tombstone.
///
/// Written when a logout could not obtain an acknowledged remote revocation
/// (offline, timeout, 5xx, dropped connection, malformed reply). It lives in an
/// app-sandbox file OUTSIDE Drift and outside the Keychain, so it survives the
/// Drift erase. It holds only `{session_id, issued_at}`: never a credential.
class RevocationTombstone {
  const RevocationTombstone({required this.sessionId, required this.issuedAt});

  /// Provider session id (the `session_id` JWT claim). Stand-in until NestJS
  /// issues a backend session id at bind (ADR-012 7.1, not built yet).
  final String? sessionId;
  final DateTime issuedAt;

  Map<String, Object?> toJson() => {
        'session_id': sessionId,
        'issued_at': issuedAt.toUtc().toIso8601String(),
      };

  static RevocationTombstone fromJson(Map<String, Object?> json) =>
      RevocationTombstone(
        sessionId: json['session_id'] as String?,
        issuedAt: DateTime.parse(json['issued_at']! as String),
      );
}

/// One file per pending session under [directory]/revocation_tombstones.
class RevocationTombstoneStore {
  RevocationTombstoneStore(this.directory);

  final Future<Directory> Function() directory;

  static const folder = 'revocation_tombstones';

  Future<Directory> _dir() async =>
      Directory('${(await directory()).path}/$folder');

  static String _name(RevocationTombstone t) {
    final id =
        (t.sessionId ?? 'unknown').replaceAll(RegExp(r'[^A-Za-z0-9-]'), '_');
    return '$id-${t.issuedAt.toUtc().microsecondsSinceEpoch}.json';
  }

  Future<void> write(RevocationTombstone tombstone) async {
    final dir = await _dir();
    await dir.create(recursive: true);
    final target = File('${dir.path}/${_name(tombstone)}');
    final temp = File('${target.path}.tmp');
    await temp.writeAsString(jsonEncode(tombstone.toJson()), flush: true);
    await temp.rename(target.path);
  }

  Future<List<RevocationTombstone>> list() async {
    final dir = await _dir();
    if (!await dir.exists()) return const [];
    final out = <RevocationTombstone>[];
    await for (final entity in dir.list()) {
      if (entity is! File || !entity.path.endsWith('.json')) continue;
      final decoded = jsonDecode(await entity.readAsString());
      out.add(
        RevocationTombstone.fromJson(
          Map<String, Object?>.from(decoded as Map),
        ),
      );
    }
    return out;
  }

  Future<void> delete(RevocationTombstone tombstone) async {
    final file = File('${(await _dir()).path}/${_name(tombstone)}');
    if (await file.exists()) await file.delete();
  }
}

/// Read the provider `session_id` claim from an access token without verifying
/// it (the token is only used to label the tombstone). Null when absent.
String? providerSessionIdOf(String? accessToken) {
  final parts = accessToken?.split('.');
  if (parts == null || parts.length != 3) return null;
  try {
    final payload =
        utf8.decode(base64Url.decode(base64Url.normalize(parts[1])));
    final claims = jsonDecode(payload);
    final id = claims is Map ? claims['session_id'] : null;
    return id is String && id.isNotEmpty ? id : null;
  } on FormatException {
    return null;
  }
}
