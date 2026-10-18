import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:uuid/uuid.dart';

import '../offline/sync_queue.dart';
import 'file_upload_models.dart';

typedef UploadOutboxDirectory = Future<Directory> Function();

/// App-owned storage for upload bytes that must survive picker-cache eviction.
///
/// Staging writes beside the destination and renames only after the bytes are
/// flushed. The same-filesystem rename is atomic, so the queue never points at
/// a partially copied attachment.
class FileUploadOutbox {
  static const directoryName = 'upload_outbox';
  static const _uuid = Uuid();

  final UploadOutboxDirectory _directory;

  FileUploadOutbox({UploadOutboxDirectory? directory})
      : _directory = directory ?? _defaultDirectory;

  static Future<Directory> _defaultDirectory() async {
    final support = await getApplicationSupportDirectory();
    return Directory(p.join(support.path, directoryName));
  }

  Future<File> stage(File source) async {
    if (!await source.exists()) {
      throw FileSystemException('Upload source does not exist', source.path);
    }
    final directory = await _directory();
    await directory.create(recursive: true);
    final id = _uuid.v4();
    final extension = p.extension(source.path);
    final temporary = File(p.join(directory.path, '.$id.part'));
    final destination = File(p.join(directory.path, '$id$extension'));

    try {
      await source.copy(temporary.path);
      final copied = await temporary.open(mode: FileMode.append);
      try {
        await copied.flush();
      } finally {
        await copied.close();
      }
      return await temporary.rename(destination.path);
    } catch (_) {
      if (await temporary.exists()) await temporary.delete();
      rethrow;
    }
  }

  File replaySource(SyncOperation operation) {
    final filePath = operation.data['filePath'] as String?;
    if (filePath == null) {
      throw const FileUploadNonRetryableException(
        'Queued upload op has no filePath — cannot replay.',
      );
    }
    final file = File(filePath);
    if (!file.existsSync()) {
      throw FileUploadNonRetryableException(
        'Queued upload source file is gone ($filePath) — cannot replay.',
      );
    }
    return file;
  }

  /// Deletes only files inside this outbox; legacy picker/gallery paths are
  /// never removed by upload cleanup.
  Future<void> deleteIfOwned(String? filePath) async {
    if (filePath == null) return;
    final directory = await _directory();
    final root = p.normalize(p.absolute(directory.path));
    final candidate = p.normalize(p.absolute(filePath));
    if (!p.isWithin(root, candidate)) return;
    final file = File(candidate);
    if (await file.exists()) await file.delete();
  }
}
