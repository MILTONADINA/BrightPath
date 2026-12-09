import 'package:material_ui/material_ui.dart';

import '../data/transport_copy.dart';

/// What the operator entered for one release (US-38.5, FR-001). There is no
/// phone-number field: a stored phone number never authorizes release.
class TransportAlightInput {
  final String outcome; // 'confirmed' | 'uncertain'
  final String? recipientRef;
  final String? verificationRef;

  const TransportAlightInput.confirmed({
    required String this.recipientRef,
    required String this.verificationRef,
  }) : outcome = 'confirmed';

  const TransportAlightInput.uncertain({this.recipientRef})
    : outcome = 'uncertain',
      verificationRef = null;
}

/// Bottom sheet: release only to a recipient verified against the current
/// handover authority, or record honestly that the handover is uncertain.
Future<TransportAlightInput?> showTransportAlightSheet(
  BuildContext context,
  String learnerName,
) => showModalBottomSheet<TransportAlightInput>(
  context: context,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (_) => _AlightSheet(learnerName: learnerName),
);

class _AlightSheet extends StatefulWidget {
  final String learnerName;
  const _AlightSheet({required this.learnerName});

  @override
  State<_AlightSheet> createState() => _AlightSheetState();
}

class _AlightSheetState extends State<_AlightSheet> {
  final _recipient = TextEditingController();
  final _verification = TextEditingController();

  @override
  void dispose() {
    _recipient.dispose();
    _verification.dispose();
    super.dispose();
  }

  String? get _recipientText =>
      _recipient.text.trim().isEmpty ? null : _recipient.text.trim();

  bool get _canConfirm =>
      _recipient.text.trim().isNotEmpty && _verification.text.trim().isNotEmpty;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      16,
      0,
      16,
      16 + MediaQuery.of(context).viewInsets.bottom,
    ),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Release ${widget.learnerName}',
          style: Theme.of(context).textTheme.titleLarge,
        ),
        const SizedBox(height: 8),
        const Text(
          'Release only to a person on the current pickup list whose '
          'identity you checked. A phone number alone is not enough.',
        ),
        const SizedBox(height: 12),
        TextField(
          key: const Key('transport-recipient-ref'),
          controller: _recipient,
          maxLength: 100,
          decoration: const InputDecoration(
            labelText: 'Recipient reference (pickup list)',
          ),
          onChanged: (_) => setState(() {}),
        ),
        TextField(
          key: const Key('transport-verification-ref'),
          controller: _verification,
          maxLength: 100,
          decoration: const InputDecoration(
            labelText: 'Verification reference',
          ),
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: 8),
        FilledButton(
          key: const Key('transport-alight-confirm'),
          style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
          onPressed: _canConfirm
              ? () => Navigator.of(context).pop(
                  TransportAlightInput.confirmed(
                    recipientRef: _recipient.text.trim(),
                    verificationRef: _verification.text.trim(),
                  ),
                )
              : null,
          child: const Text('Record verified handover'),
        ),
        const SizedBox(height: 8),
        OutlinedButton(
          key: const Key('transport-alight-uncertain'),
          style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
          onPressed: () => Navigator.of(
            context,
          ).pop(TransportAlightInput.uncertain(recipientRef: _recipientText)),
          child: const Text('I could not verify the recipient'),
        ),
        const SizedBox(height: 4),
        const Text(TransportCopy.handoverUnconfirmed),
      ],
    ),
  );
}
