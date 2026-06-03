import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/image_optimizer.dart';

void main() {
  group('supabaseThumbUrl', () {
    test('returns original url for non-Supabase URLs', () {
      const url = 'https://cdn.example.com/image.png';
      expect(supabaseThumbUrl(url, width: 100), url);
    });

    test('returns empty string for empty url', () {
      expect(supabaseThumbUrl('', width: 100), '');
    });

    test('appends width param to Supabase storage URL', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('width=200'));
    });

    test('appends height param when provided', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200, height: 150);
      expect(result, contains('height=150'));
    });

    test('does not append height when not provided', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, isNot(contains('height')));
    });

    test('appends quality=80', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('quality=80'));
    });

    test('appends resize=cover', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('resize=cover'));
    });

    test('uses ? separator when no existing query params', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('?width=200'));
    });

    test('uses & separator when existing query params present', () {
      const url =
          'https://example.supabase.co/storage/v1/object/public/img.png?token=abc';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('&width=200'));
    });

    test('non-storage Supabase URL is returned unchanged', () {
      const url = 'https://example.supabase.co/auth/v1/user';
      expect(supabaseThumbUrl(url, width: 100), url);
    });
  });
}
