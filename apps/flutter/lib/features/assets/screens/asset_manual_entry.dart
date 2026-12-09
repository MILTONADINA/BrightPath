import 'package:material_ui/material_ui.dart';

import '../providers/asset_scan_session.dart';

/// Manual entry alternative to a camera scan (WCAG 2.2 AA). A hardware
/// barcode/RFID wedge that types into the focused field and presses enter
/// uses the same path. Targets are at least 48 dp.
class AssetManualEntry extends StatefulWidget {
  const AssetManualEntry({super.key, required this.session});

  final AssetScanSession session;

  @override
  State<AssetManualEntry> createState() => _AssetManualEntryState();
}

class _AssetManualEntryState extends State<AssetManualEntry> {
  final _code = TextEditingController();
  final _quantity = TextEditingController(text: '1');
  final _focus = FocusNode();
  String? _error;

  @override
  void dispose() {
    _code.dispose();
    _quantity.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _add() {
    final rejection = widget.session.capture(
      _code.text,
      quantity: _quantity.text.trim(),
    );
    setState(() => _error = _messageFor(rejection));
    if (rejection == null) {
      _code.clear();
      _quantity.text = '1';
      _focus.requestFocus();
    }
  }

  static String? _messageFor(AssetCaptureRejection? rejection) {
    switch (rejection) {
      case null:
        return null;
      case AssetCaptureRejection.empty:
        return 'Enter or scan a code';
      case AssetCaptureRejection.tooLong:
        return 'Code is too long (255 characters at most)';
      case AssetCaptureRejection.badQuantity:
        return 'Quantity must be a number, for example 1 or 2.5';
      case AssetCaptureRejection.full:
        return '100 scans captured. Send them before scanning more.';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          key: const Key('asset-scan-code-field'),
          controller: _code,
          focusNode: _focus,
          autofocus: true,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _add(),
          decoration: InputDecoration(
            labelText: 'Barcode, tag or asset code',
            helperText: 'Type the code or use a connected scanner',
            errorText: _error,
            border: const OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            SizedBox(
              width: 120,
              child: TextField(
                key: const Key('asset-scan-quantity-field'),
                controller: _quantity,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(
                  labelText: 'Quantity',
                  border: OutlineInputBorder(),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: FilledButton.icon(
                key: const Key('asset-scan-add-button'),
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: _add,
                icon: const Icon(Icons.add),
                label: const Text('Add scan'),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
