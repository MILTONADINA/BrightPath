import 'dart:convert';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

import '../../../core/auth/auth_compliance_api.dart';

class MfaEnrollmentDetails extends StatelessWidget {
  const MfaEnrollmentDetails({super.key, required this.enrollment});

  final MfaEnrollment enrollment;

  @override
  Widget build(BuildContext context) {
    final qrBytes = _decodeDataUrl(enrollment.qrCode);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Scan this code with an authenticator app. If scanning is not '
          'available, enter the setup key manually.',
        ),
        const SizedBox(height: 12),
        if (qrBytes != null)
          Center(
            child: Image.memory(
              qrBytes,
              width: 220,
              height: 220,
              semanticLabel: 'Authenticator setup QR code',
            ),
          ),
        const SizedBox(height: 12),
        const Text('Setup key'),
        SelectableText(
          enrollment.secret,
          key: const ValueKey('mfa-secret'),
          style: const TextStyle(fontFamily: 'monospace'),
        ),
        const SizedBox(height: 16),
        const Text(
          'Save these one-time recovery codes somewhere private. They are '
          'shown only once.',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 8),
        SelectableText(
          enrollment.backupCodes.join('\n'),
          key: const ValueKey('mfa-backup-codes'),
          style: const TextStyle(fontFamily: 'monospace'),
        ),
      ],
    );
  }
}

Uint8List? _decodeDataUrl(String value) {
  final comma = value.indexOf(',');
  if (comma < 0 || !value.substring(0, comma).contains(';base64')) return null;
  try {
    return base64Decode(value.substring(comma + 1));
  } catch (_) {
    return null;
  }
}
