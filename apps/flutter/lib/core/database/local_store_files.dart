import 'dart:io';

/// The files of one local store: the database and the two companions SQLite
/// creates beside it (ADR-011 decision 1, "Erasure").
class LocalStoreFiles {
  const LocalStoreFiles(this.main);

  final File main;

  File get wal => File('${main.path}-wal');

  File get shm => File('${main.path}-shm');

  List<File> get all => [main, wal, shm];

  Future<bool> anyExists() async {
    for (final file in all) {
      if (await file.exists()) return true;
    }
    return false;
  }

  /// ADR-011 decision 5 / open-state matrix: a readable 16-byte header means a
  /// database written by a pre-encryption build. SQLCipher files have no
  /// readable header, so this can never match an encrypted store.
  Future<bool> hasPlaintextHeader() async {
    if (!await main.exists()) return false;
    final handle = await main.open();
    try {
      final header = await handle.read(plaintextSqliteHeader.length);
      return String.fromCharCodes(header) == plaintextSqliteHeader;
    } finally {
      await handle.close();
    }
  }

  /// ADR-011 decision 5: delete the plaintext database and both companions,
  /// then confirm all three are gone (`INV-SEC-024` verify-before-delete; a
  /// failed delete throws and blocks admission). The `-wal` and `-shm` are
  /// deleted with the main file because they hold plaintext pages too.
  Future<void> purge() async {
    for (final file in all) {
      if (await file.exists()) await file.delete();
    }
    for (final file in all) {
      if (await file.exists()) {
        throw FileSystemException('local store file survived the purge', file.path);
      }
    }
  }
}

/// The 16-byte header of a plaintext SQLite database.
const plaintextSqliteHeader = 'SQLite format 3\u0000';
