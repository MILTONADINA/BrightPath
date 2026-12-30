import 'package:material_ui/material_ui.dart';

import '../../../core/ux/motion_and_targets.dart';
import '../../../core/ux/semantic_status_badge.dart';
import '../../../core/ux/semantic_status_tokens.dart';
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
      margin: const EdgeInsetsDirectional.only(bottom: 12),
      color: isSelected ? theme.colorScheme.primaryContainer : null,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        // Feature 40 FR-002: the card is the class's tap target, at least
        // 48 dp tall and growing with text scale; padding is directional so
        // the row mirrors in right-to-left.
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: kMinTapTarget),
          child: Padding(
            padding: const EdgeInsetsDirectional.all(16),
            child: Row(
              children: [
                _buildIcon(context, theme),
                const SizedBox(width: 16),
                Expanded(child: _buildDetails(context, theme)),
                _buildTrailing(context, theme),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildIcon(BuildContext context, ThemeData theme) {
    final done = BrightPathStatusTokens.of(context)
        .tokenFor(SemanticStatus.success);
    // Decorative: the "Done" badge carries the meaning in text.
    return ExcludeSemantics(
      child: Container(
        width: 48,
        height: 48,
        decoration: BoxDecoration(
          color: classItem.marked
              ? done.background
              : theme.colorScheme.primaryContainer,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Icon(
          classItem.marked ? done.icon : Icons.checklist,
          color: classItem.marked ? done.foreground : theme.colorScheme.primary,
        ),
      ),
    );
  }

  Widget _buildDetails(BuildContext context, ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          classItem.name,
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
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
          style: theme.textTheme.bodySmall?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
      ],
    );
  }

  Widget _buildTrailing(BuildContext context, ThemeData theme) {
    if (classItem.marked) {
      return SemanticStatusBadge(
        status: SemanticStatus.success,
        label: context.l10n.done,
      );
    }
    // Directional chevron: points to the reading end in right-to-left.
    return ExcludeSemantics(
      child: Icon(
        Directionality.of(context) == TextDirection.rtl
            ? Icons.chevron_left
            : Icons.chevron_right,
        color: theme.colorScheme.onSurfaceVariant,
      ),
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
            padding: const EdgeInsetsDirectional.all(16),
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
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 16),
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
