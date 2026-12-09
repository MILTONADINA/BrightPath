import 'package:material_ui/material_ui.dart';

/// Outlined text field of the clinic-visit form. [errorText] carries a
/// server-side field error (Feature 25 FR-008); a local [validator] message
/// takes precedence. The controller is never cleared by an error.
class ClinicVisitTextField extends StatelessWidget {
  const ClinicVisitTextField({
    super.key,
    required this.controller,
    required this.label,
    required this.validator,
    this.errorText,
    this.onChanged,
    this.maxLines = 1,
    this.keyboardType,
  });

  final TextEditingController controller;
  final String label;
  final FormFieldValidator<String> validator;
  final String? errorText;
  final ValueChanged<String>? onChanged;
  final int maxLines;
  final TextInputType? keyboardType;

  @override
  Widget build(BuildContext context) => TextFormField(
    controller: controller,
    decoration: InputDecoration(
      labelText: label,
      border: const OutlineInputBorder(),
      errorText: errorText,
    ),
    maxLines: maxLines,
    keyboardType: keyboardType,
    onChanged: onChanged,
    validator: validator,
  );
}
