const defaultSupabaseUrl = 'https://goyccjlekcczyyjipcqx.supabase.co';
const defaultSupabasePublishableKey =
    'sb_publishable_VEBWzGVt4QLRCbakgtommw_nKOsx9F0';

const supabaseBuildUrl = String.fromEnvironment(
  'SUPABASE_URL',
  defaultValue: defaultSupabaseUrl,
);
const supabaseBuildPublishableKey = String.fromEnvironment(
  'SUPABASE_ANON_KEY',
  defaultValue: defaultSupabasePublishableKey,
);

void validateSupabaseBuildConfig({
  required String url,
  required String publishableKey,
}) {
  final uri = Uri.tryParse(url);
  if (uri == null || uri.scheme != 'https' || uri.host.isEmpty) {
    throw StateError('SUPABASE_URL must be a non-empty HTTPS URL');
  }
  if (publishableKey.trim().isEmpty) {
    throw StateError('SUPABASE_ANON_KEY must not be empty');
  }
}
