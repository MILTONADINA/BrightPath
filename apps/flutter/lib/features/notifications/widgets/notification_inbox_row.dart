import 'package:material_ui/material_ui.dart';

import '../domain/notification_destination.dart';
import '../domain/notification_feed.dart';
import '../providers/notification_inbox_controller.dart';
import 'notification_inbox_copy.dart';

/// One notification: its text, its read state in words and, when unread, the
/// action that records a receipt. Opening an unread row records one too.
class NotificationInboxRow extends StatelessWidget {
  const NotificationInboxRow({
    required this.notification,
    required this.mark,
    required this.onMarkRead,
    required this.onOpen,
    super.key,
  });

  final InboxNotification notification;
  final MarkPhase? mark;
  final VoidCallback onMarkRead;
  final void Function(String route) onOpen;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final destination = destinationFor(notification);
    final problem = switch (mark) {
      MarkPhase.failed => NotificationInboxCopy.markFailed,
      MarkPhase.offline => NotificationInboxCopy.markOffline,
      MarkPhase.pending || null => null,
    };
    final pending = mark == MarkPhase.pending;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MergeSemantics(
          child: Semantics(
            button: destination != null,
            hint: destination != null ? NotificationInboxCopy.opens : null,
            child: InkWell(
              // NI-9: the receipt is requested, never awaited, so a slow or
              // failed mark cannot hold the screen the row leads to.
              onTap: destination == null
                  ? null
                  : () {
                      if (!notification.read) onMarkRead();
                      onOpen(destination);
                    },
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      notification.title,
                      style: theme.textTheme.titleMedium,
                    ),
                    Text(notification.message),
                    Text(
                      notification.read
                          ? NotificationInboxCopy.read
                          : NotificationInboxCopy.unread,
                      style: theme.textTheme.labelLarge,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (problem != null)
          Padding(
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 16),
            child: Semantics(
              liveRegion: true,
              child: Text(
                problem,
                style: TextStyle(color: theme.colorScheme.error),
              ),
            ),
          ),
        if (!notification.read)
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: TextButton(
              onPressed: pending ? null : onMarkRead,
              child: Text(
                pending
                    ? NotificationInboxCopy.marking
                    : NotificationInboxCopy.markRead,
                semanticsLabel: pending
                    ? NotificationInboxCopy.marking
                    : NotificationInboxCopy.markReadLabel(notification.title),
              ),
            ),
          ),
        const Divider(height: 1),
      ],
    );
  }
}
