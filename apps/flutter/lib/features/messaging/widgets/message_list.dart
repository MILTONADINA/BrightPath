import 'package:flutter/material.dart';
import '../../../l10n/l10n_context.dart';
import '../models/message_models.dart';
import 'message_bubble.dart';

/// Scrollable list of messages with date separators, loading/error/empty states.
///
/// Calls [onScrollNearTop] when the user scrolls close to the top so the parent
/// can trigger pagination (load older messages).
class MessageList extends StatelessWidget {
  final List<Message> messages;
  final String currentUserId;
  final bool isLoading;
  final String? error;
  final ScrollController scrollController;
  final VoidCallback onRetry;

  const MessageList({
    super.key,
    required this.messages,
    required this.currentUserId,
    required this.isLoading,
    required this.error,
    required this.scrollController,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (error != null && messages.isEmpty) {
      debugPrint('[Messages] message load failed: $error');
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(context.l10n.couldNotLoadMessages),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: onRetry,
              child: Text(context.l10n.retry),
            ),
          ],
        ),
      );
    }

    if (messages.isEmpty) {
      return Center(
        child: Text(
          context.l10n.noMessages,
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
      );
    }

    return ListView.builder(
      controller: scrollController,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      itemCount: messages.length,
      itemBuilder: (context, index) {
        final message = messages[index];
        final isMe = message.sender.id == currentUserId;
        final isPending = message.id.startsWith('pending_');

        final showDateSeparator = index == 0 ||
            !_isSameDay(
              messages[index - 1].createdAt,
              message.createdAt,
            );

        return Column(
          children: [
            if (showDateSeparator) DateSeparator(date: message.createdAt),
            MessageBubble(
              message: message,
              isMe: isMe,
              isPending: isPending,
            ),
          ],
        );
      },
    );
  }

  bool _isSameDay(DateTime a, DateTime b) {
    return a.year == b.year && a.month == b.month && a.day == b.day;
  }
}
