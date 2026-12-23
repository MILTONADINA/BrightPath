import 'package:material_ui/material_ui.dart';

import '../../../core/view_state/view_state_panel.dart';
import '../providers/notification_inbox_controller.dart';
import 'notification_inbox_copy.dart';
import 'notification_inbox_row.dart';

/// Renders the controller's phase. "No notifications" appears only for a
/// loaded, complete and empty inbox.
class NotificationInboxBody extends StatelessWidget {
  const NotificationInboxBody({
    required this.controller,
    required this.onOpen,
    super.key,
  });

  final NotificationInboxController controller;
  final void Function(String route) onOpen;

  @override
  Widget build(BuildContext context) => switch (controller.phase) {
        InboxPhase.loading => const NotificationInboxNotice(
            icon: Icons.hourglass_top,
            message: NotificationInboxCopy.loading,
            busy: true,
          ),
        InboxPhase.offline => NotificationInboxNotice(
            icon: Icons.cloud_off_outlined,
            message: NotificationInboxCopy.offline,
            onRetry: controller.reload,
          ),
        InboxPhase.refused => const NotificationInboxNotice(
            icon: Icons.lock_outline,
            message: NotificationInboxCopy.refused,
          ),
        InboxPhase.failed => NotificationInboxNotice(
            icon: Icons.error_outline,
            message: NotificationInboxCopy.failed,
            onRetry: controller.reload,
          ),
        InboxPhase.ready =>
          controller.items.isEmpty && controller.nextCursor == null
              ? const NotificationInboxNotice(
                  icon: Icons.inbox_outlined,
                  message: NotificationInboxCopy.empty,
                )
              : _list(context),
      };

  Widget _list(BuildContext context) {
    final unread = controller.unread;
    final items = controller.items;
    return ListView.builder(
      itemCount: items.length + 2,
      itemBuilder: (context, index) {
        if (index == 0) {
          return unread == null
              ? const SizedBox.shrink()
              : Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(16, 8, 16, 0),
                  child: Text(NotificationInboxCopy.unreadCount(unread)),
                );
        }
        if (index > items.length) return _footer(context);
        final item = items[index - 1];
        return NotificationInboxRow(
          key: ValueKey(item.id),
          notification: item,
          mark: controller.marks[item.id],
          onMarkRead: () => controller.markRead(item.id),
          onOpen: onOpen,
        );
      },
    );
  }

  Widget _footer(BuildContext context) {
    if (controller.nextCursor == null) return const SizedBox.shrink();
    if (controller.more == MorePhase.loading) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    final problem = switch (controller.more) {
      MorePhase.failed => NotificationInboxCopy.moreFailed,
      MorePhase.offline => NotificationInboxCopy.moreOffline,
      MorePhase.idle || MorePhase.loading => null,
    };
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          if (problem != null)
            Semantics(liveRegion: true, child: Text(problem)),
          OutlinedButton(
            style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
            onPressed: controller.loadMore,
            child: const Text(NotificationInboxCopy.loadMore),
          ),
        ],
      ),
    );
  }
}

/// A scrollable status panel, so large text never overflows a small phone.
class NotificationInboxNotice extends StatelessWidget {
  const NotificationInboxNotice({
    required this.icon,
    required this.message,
    this.detail,
    this.onRetry,
    this.busy = false,
    super.key,
  });

  final IconData icon;
  final String message;
  final String? detail;
  final VoidCallback? onRetry;
  final bool busy;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        child: ViewStatePanel(
          semanticsLabel: message,
          icon: icon,
          message: message,
          detail: detail,
          actionLabel: NotificationInboxCopy.retry,
          onAction: onRetry,
          busy: busy,
        ),
      );
}
