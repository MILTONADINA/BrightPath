import 'package:brightpath/core/auth/supabase_build_config.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('documented build path embeds a usable production auth configuration',
      () {
    expect(supabaseBuildUrl, startsWith('https://'));
    expect(supabaseBuildPublishableKey, isNotEmpty);
    expect(supabaseBuildPublishableKey, startsWith('sb_publishable_'));
    expect(
      () => validateSupabaseBuildConfig(
        url: supabaseBuildUrl,
        publishableKey: supabaseBuildPublishableKey,
      ),
      returnsNormally,
    );
  });

  test('partial or insecure release configuration fails closed', () {
    expect(
      () => validateSupabaseBuildConfig(
        url: defaultSupabaseUrl,
        publishableKey: '',
      ),
      throwsA(isA<StateError>()),
    );
    expect(
      () => validateSupabaseBuildConfig(
        url: 'http://example.test',
        publishableKey: 'sb_publishable_custom',
      ),
      throwsA(isA<StateError>()),
    );
  });

  test('a complete custom HTTPS project configuration remains supported', () {
    expect(
      () => validateSupabaseBuildConfig(
        url: 'https://custom-project.supabase.co',
        publishableKey: 'sb_publishable_custom',
      ),
      returnsNormally,
    );
  });
}
