import 'package:flutter/material.dart';

import '../../../core/view_state/view_state.dart';
import '../../../core/view_state/view_state_view.dart';
import '../../../l10n/l10n_context.dart';

import 'attendance_models.dart';

/// A card representing a single class in the attendance class list.
///
/// Shows class name, subject, student count, and a "Done" badge if already
/// marked. Highlights when [isSelected] is true (master-detail mode).
class AttendanceClassCard extends StatelessWidget {
  final AttendanceClassItem classItem;
  final bool isSelected;
  final VoidCallback? onTap;

  const AttendanceClassCard({
    super.key,
    required this.classItem,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: isSelected ? theme.colorScheme.primaryContainer : null,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              _buildIcon(theme),
              const SizedBox(width: 16),
              Expanded(child: _buildDetails(context, theme)),
              _buildTrailing(context, theme),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildIcon(ThemeData theme) {
    return Container(
      width: 48,
      height: 48,
      decoration: BoxDecoration(
        color: classItem.marked
            ? Colors.green.withValues(alpha: 0.1)
            : theme.colorScheme.primaryContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Icon(
        classItem.marked ? Icons.check_circle : Icons.checklist,
        color: classItem.marked ? Colors.green : theme.colorScheme.primary,
      ),
    );
  }

  Widget _buildDetails(BuildContext context, ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          classItem.name,
          style: theme.textTheme.titleMedium
              ?.copyWith(fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 4),
        Text(
          // GET /classes has no subject/time and `capacity` is the room
          // capacity, NOT an enrollment count — label it honestly and skip
          // whatever is absent instead of rendering "· 0 students ·".
          [
            if (classItem.subject.isNotEmpty) classItem.subject,
            if (classItem.students > 0)
              context.l10n.capacityCount(classItem.students),
            if (classItem.time.isNotEmpty) classItem.time,
          ].join(' · '),
          style: theme.textTheme.bodySmall
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
      ],
    );
  }

  Widget _buildTrailing(BuildContext context, ThemeData theme) {
    if (classItem.marked) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: Colors.green.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(4),
        ),
        child: Text(
          context.l10n.done,
          style: const TextStyle(
            color: Colors.green,
            fontSize: 12,
            fontWeight: FontWeight.w600,
          ),
        ),
      );
    }
    return Icon(
      Icons.chevron_right,
      color: theme.colorScheme.onSurfaceVariant,
    );
  }
}

/// A scrollable list of [AttendanceClassCard] items with an optional date
/// header. Used in both mobile and master-detail layouts.
class AttendanceClassList extends StatelessWidget {
  final List<AttendanceClassItem> classes;
  final String? selectedId;
  final ValueChanged<AttendanceClassItem> onTap;
  final Widget? dateHeader;

  const AttendanceClassList({
    super.key,
    required this.classes,
    required this.selectedId,
    required this.onTap,
    required this.dateHeader,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (dateHeader != null)
          Padding(
            padding: const EdgeInsets.all(16),
            child: dateHeader!,
          ),
        if (classes.isEmpty)
          // The list now holds only the classes this user may actually mark, so
          // an empty result is a real answer ("none are assigned to you") and
          // must say so rather than render a blank screen.
          Expanded(
            child: ViewStateView<List<AttendanceClassItem>>(
              state: Empty(cause: context.l10n.noClassesScheduled),
              builder: (_, __) => const SizedBox.shrink(),
            ),
          )
        else
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: classes.length,
              itemBuilder: (context, index) {
                final cls = classes[index];
                return AttendanceClassCard(
                  classItem: cls,
                  isSelected: cls.id == selectedId,
                  onTap: cls.marked ? null : () => onTap(cls),
                );
              },
            ),
          ),
      ],
    );
  }
}
