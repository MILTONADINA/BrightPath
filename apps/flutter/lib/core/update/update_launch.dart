import 'package:url_launcher/url_launcher.dart';

// ---------------------------------------------------------------------------
// Internal URL launch helper used by the update screens and dialog.
// ---------------------------------------------------------------------------

Future<void> launchExternalUrl(String url) async {
  final uri = Uri.tryParse(url);
  if (uri == null) return;
  if (await canLaunchUrl(uri)) {
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }
}
