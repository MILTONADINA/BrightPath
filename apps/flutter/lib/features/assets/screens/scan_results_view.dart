import 'package:material_ui/material_ui.dart';

import '../domain/asset_release_admission.dart';
import '../models/asset_scan_intent.dart';
import '../providers/asset_scan_session.dart';

/// Per-item scan list. Every row reads as one of: held (unknown on this
/// device, never sent), not yet applied, or the server's typed result.
/// A scan is never shown as custody or stock authority.
class ScanResultsView extends StatelessWidget {
  const ScanResultsView({super.key, required this.captures});

  final List<CapturedScan> captures;

  @override
  Widget build(BuildContext context) {
    if (captures.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Text(
          'No scans yet. A scan is an identity check only; custody changes '
          'only through an authorised handover or count.',
          textAlign: TextAlign.center,
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final capture in captures.reversed) _ScanRow(capture: capture),
      ],
    );
  }
}

class _ScanRow extends StatelessWidget {
  const _ScanRow({required this.capture});

  final CapturedScan capture;

  @override
  Widget build(BuildContext context) {
    final status = scanStatusText(capture);
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      container: true,
      label: '${capture.identityHint}. $status',
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: ListTile(
          key: Key('asset-scan-row-${capture.sequence}'),
          leading: Icon(_icon(capture), color: _color(capture, scheme)),
          title: Text(capture.identityHint),
          subtitle: Text(status),
        ),
      ),
    );
  }

  static IconData _icon(CapturedScan c) {
    if (c.intent == null) return Icons.help_outline;
    final code = c.result?.code;
    if (code == null) return Icons.schedule;
    if (code == AssetScanResultCode.applied) return Icons.check_circle;
    if (code == AssetScanResultCode.duplicate) return Icons.copy_all;
    return Icons.error_outline;
  }

  static Color _color(CapturedScan c, ColorScheme scheme) {
    final code = c.result?.code;
    if (code == AssetScanResultCode.applied) return scheme.primary;
    if (code == null || code == AssetScanResultCode.duplicate) {
      return scheme.outline;
    }
    return scheme.error;
  }
}

/// Text for one capture's state.
String scanStatusText(CapturedScan capture) {
  if (capture.intent == null) {
    return 'Unknown on this device - not sent. Ask the asset officer to '
        'check this code.';
  }
  final result = capture.result;
  if (result == null) return assetNotYetApplied;
  final reason = result.reason == null ? '' : ' (${result.reason})';
  return '${result.code.label}$reason';
}
