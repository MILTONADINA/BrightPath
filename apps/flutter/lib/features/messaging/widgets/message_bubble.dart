import 'package:material_ui/material_ui.dart';

import '../../../core/performance/image_optimizer.dart';
import '../domain/message_time.dart';
import '../models/message_models.dart';

/// A single chat message bubble with alignment based on sender.
///
/// Shows text content or an image attachment, timestamp, pending indicator,
/// and edited label. Used inside the conversation detail message list.
class MessageBubble extends StatelessWidget {
  final Message message;
  final bool isMe;
  final bool isPending;

  const MessageBubble({
    super.key,
    required this.message,
    required this.isMe,
    required this.isPending,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Align(
      // Feature 40 FR-002: own messages sit at the reading end, so the
      // thread mirrors in right-to-left.
      alignment: isMe
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: Container(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.75,
        ),
        margin: const EdgeInsets.symmetric(vertical: 2),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: isMe
              ? theme.colorScheme.primary
              : theme.colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadiusDirectional.only(
            topStart: const Radius.circular(16),
            topEnd: const Radius.circular(16),
            bottomStart: Radius.circular(isMe ? 16 : 4),
            bottomEnd: Radius.circular(isMe ? 4 : 16),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            _buildContent(theme),
            const SizedBox(height: 2),
            _buildMetaRow(theme),
          ],
        ),
      ),
    );
  }

  Widget _buildContent(ThemeData theme) {
    if (message.contentType == 'image' && message.attachmentUrl != null) {
      // FLT-8: route attachments through OptimizedNetworkImage (Supabase
      // thumbnail transform + LRU provider cache + lazy load + shimmer)
      // instead of decoding a full-resolution photo into a 200x200 box.
      return OptimizedNetworkImage(
        url: message.attachmentUrl!,
        width: 200,
        height: 200,
        fit: BoxFit.cover,
        borderRadius: BorderRadius.circular(8),
        errorIcon: Icons.broken_image_outlined,
      );
    }

    if (message.content.isNotEmpty) {
      return Text(
        message.content,
        style: theme.textTheme.bodyMedium?.copyWith(
          color: isMe
              ? theme.colorScheme.onPrimary
              : theme.colorScheme.onSurface,
        ),
      );
    }

    return const SizedBox.shrink();
  }

  Widget _buildMetaRow(ThemeData theme) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          messageClockLabel(message.createdAt),
          style: theme.textTheme.bodySmall?.copyWith(
            fontSize: 10,
            color: isMe
                ? theme.colorScheme.onPrimary.withValues(alpha: 0.7)
                : theme.colorScheme.onSurfaceVariant,
          ),
        ),
        if (isPending) ...[
          const SizedBox(width: 4),
          SizedBox(
            width: 10,
            height: 10,
            child: CircularProgressIndicator(
              strokeWidth: 1.5,
              color: isMe
                  ? theme.colorScheme.onPrimary
                  : theme.colorScheme.primary,
            ),
          ),
        ],
        if (message.isEdited) ...[
          const SizedBox(width: 4),
          Text(
            'edited',
            style: theme.textTheme.bodySmall?.copyWith(
              fontSize: 10,
              fontStyle: FontStyle.italic,
              color: isMe
                  ? theme.colorScheme.onPrimary.withValues(alpha: 0.7)
                  : theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ],
    );
  }
}

/// Date separator chip shown between messages on different days.
class DateSeparator extends StatelessWidget {
  final DateTime date;

  const DateSeparator({super.key, required this.date});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final label = messageDateLabel(date);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Center(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(
            label,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
              fontSize: 11,
            ),
          ),
        ),
      ),
    );
  }
}
