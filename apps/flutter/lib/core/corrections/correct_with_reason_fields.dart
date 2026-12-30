import 'package:material_ui/material_ui.dart';

import 'correction_copy.dart';
import 'correction_models.dart';

/// Read-only display of the committed version being corrected.
class CorrectionPriorVersion extends StatelessWidget {
  final CorrectionTarget target;

  const CorrectionPriorVersion({super.key, required this.target});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final text = correctionPriorText(
      target.committedVersion,
      target.priorValueLabel,
    );
    return Semantics(
      container: true,
      readOnly: true,
      label: '${target.recordLabel}. $text',
      excludeSemantics: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: theme.colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(target.recordLabel, style: theme.textTheme.labelLarge),
            const SizedBox(height: 4),
            Text(text, style: theme.textTheme.bodyMedium),
          ],
        ),
      ),
    );
  }
}

/// Picks the corrected value: chips for a closed set, otherwise a field.
class CorrectionValueInput extends StatelessWidget {
  final CorrectionTarget target;
  final String value;
  final bool enabled;
  final ValueChanged<String> onChanged;

  const CorrectionValueInput({
    super.key,
    required this.target,
    required this.value,
    required this.enabled,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    final choices = target.choices;
    if (choices == null) {
      return TextFormField(
        initialValue: value,
        enabled: enabled,
        onChanged: onChanged,
        decoration: const InputDecoration(
          labelText: correctionValueLabel,
          border: OutlineInputBorder(),
        ),
      );
    }
    return Semantics(
      container: true,
      label: correctionValueLabel,
      child: Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final c in choices)
            ChoiceChip(
              label: Text(c.label),
              selected: value == c.value,
              materialTapTargetSize: MaterialTapTargetSize.padded,
              onSelected: enabled ? (_) => onChanged(c.value) : null,
            ),
        ],
      ),
    );
  }
}
