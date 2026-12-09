import 'package:material_ui/material_ui.dart';

import '../../../core/ux/person_initials.dart';
import '../../../core/ux/person_name_display.dart';
import '../domain/message_time.dart';
import '../models/message_models.dart';

/// A single conversation row in the inbox list.
///
/// Displays avatar initials, display name, last message preview,
/// timestamp, and unread count badge.
class ConversationTile extends StatelessWidget {
  final Conversation conversation;
  final String currentUserId;
  final bool isSelected;
  final VoidCallback onTap;

  const ConversationTile({
    super.key,
    required this.conversation,
    required this.currentUserId,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final hasUnread = conversation.unreadCount > 0;
    final displayName = conversation.displayName(currentUserId);
    final initials = personInitials(displayName);
    final lastMsg = conversation.lastMessage?.content ?? 'No messages yet';
    final timeAgo = conversation.lastMessageAt != null
        ? messageAgeLabel(conversation.lastMessageAt!)
        : '';

    return Material(
      color: isSelected
          ? theme.colorScheme.primaryContainer
          : Colors.transparent,
      child: ListTile(
        contentPadding: const EdgeInsetsDirectional.symmetric(
          horizontal: 16,
          vertical: 4,
        ),
        // Decorative: the name below is the accessible name.
        leading: ExcludeSemantics(
          child: CircleAvatar(
            backgroundColor: hasUnread
                ? theme.colorScheme.primary
                : theme.colorScheme.surfaceContainerHighest,
            child: Text(
              initials,
              style: TextStyle(
                color: hasUnread
                    ? theme.colorScheme.onPrimary
                    : theme.colorScheme.onSurface,
                fontSize: 14,
              ),
            ),
          ),
        ),
        // Feature 40 US-40.3: a single-part or non-Latin name renders whole;
        // truncation keeps the full name as the accessible name.
        title: PersonNameText(
          displayName,
          style: theme.textTheme.bodyLarge?.copyWith(
            fontWeight: hasUnread ? FontWeight.bold : FontWeight.normal,
          ),
        ),
        subtitle: Text(
          lastMsg,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: theme.textTheme.bodySmall?.copyWith(
            color: hasUnread
                ? theme.colorScheme.onSurface
                : theme.colorScheme.onSurfaceVariant,
          ),
        ),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              timeAgo,
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
                fontSize: 11,
              ),
            ),
            if (hasUnread) ...[
              const SizedBox(height: 4),
              Container(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: 6,
                  vertical: 2,
                ),
                decoration: BoxDecoration(
                  color: theme.colorScheme.primary,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  '${conversation.unreadCount}',
                  style: TextStyle(
                    color: theme.colorScheme.onPrimary,
                    fontSize: 11,
                  ),
                ),
              ),
            ],
          ],
        ),
        onTap: onTap,
      ),
    );
  }
}
