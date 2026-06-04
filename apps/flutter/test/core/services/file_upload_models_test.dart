import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/services/file_upload_models.dart';

void main() {
  group('UploadResult', () {
    test('holds fileUrl and fileId', () {
      const r = UploadResult(fileUrl: 'https://x/y.png', fileId: 'f-1');
      expect(r.fileUrl, 'https://x/y.png');
      expect(r.fileId, 'f-1');
    });
  });

  group('UploadProgress', () {
    test('holds fraction/sent/total', () {
      const p = UploadProgress(fraction: 0.5, sent: 50, total: 100);
      expect(p.fraction, 0.5);
      expect(p.sent, 50);
      expect(p.total, 100);
    });
  });

  group('FileUploadException', () {
    test('toString includes the message', () {
      const e = FileUploadException('boom');
      expect(e.message, 'boom');
      expect(e.toString(), 'FileUploadException: boom');
      expect(e, isA<Exception>());
    });

    test('offline subclass is a FileUploadException', () {
      const e = FileUploadOfflineException('no network');
      expect(e, isA<FileUploadException>());
      expect(e.message, 'no network');
      expect(e.toString(), 'FileUploadException: no network');
    });
  });
}
