import 'package:flutter/material.dart';

import '../data/student_option.dart';

/// Typeahead form field that resolves a typed name/admission number to a
/// [StudentOption] carrying the student's UUID.
///
/// Replaces the old free-text "Student ID" field: the backend requires
/// `student_id` to be a UUID (`@IsUUID()` on both the direct POST and the
/// offline sync replay), so free text made every offline clinic visit a
/// poison op that 400'd on each replay and was silently evicted — losing the
/// medical record. Validation fails until an option is actually selected, so
/// a save (online or offline) can only ever carry a bound UUID.
class StudentPickerField extends StatelessWidget {
  final StudentOption? selected;
  final ValueChanged<StudentOption?> onChanged;
  final Future<List<StudentOption>> Function(String query) search;

  const StudentPickerField({
    super.key,
    required this.selected,
    required this.onChanged,
    required this.search,
  });

  @override
  Widget build(BuildContext context) {
    return Autocomplete<StudentOption>(
      displayStringForOption: (option) => option.label,
      optionsBuilder: (TextEditingValue value) async {
        final query = value.text.trim();
        if (query.length < 2) return const Iterable<StudentOption>.empty();
        return search(query);
      },
      onSelected: onChanged,
      fieldViewBuilder: (context, controller, focusNode, onFieldSubmitted) {
        return TextFormField(
          controller: controller,
          focusNode: focusNode,
          decoration: const InputDecoration(
            labelText: 'Student *',
            hintText: 'Search by name or admission number',
            border: OutlineInputBorder(),
            prefixIcon: Icon(Icons.person_search),
          ),
          validator: (_) => selected == null
              ? 'Search and select a student from the list'
              : null,
          onChanged: (text) {
            // Editing after a selection unbinds it — the UUID must always
            // correspond to what is shown in the field.
            if (selected != null && text != selected!.label) {
              onChanged(null);
            }
          },
          onFieldSubmitted: (_) => onFieldSubmitted(),
        );
      },
    );
  }
}
