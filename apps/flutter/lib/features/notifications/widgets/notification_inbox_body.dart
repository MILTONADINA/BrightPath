import 'package:material_ui/material_ui.dart';

import '../../../core/view_state/view_state_panel.dart';
import '../../../l10n/l10n_context.dart';
import '../providers/notification_inbox_controller.dart';
import 'notification_inbox_l10n.dart';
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
  Widget build(BuildContext context) {
    final copy = context.inboxL10n;
    return switch (controller.phase) {
      InboxPhase.loading => NotificationInboxNotice(
          icon: Icons.hourglass_top,
          message: copy.inboxLoading,
          busy: true,
        ),
      InboxPhase.offline => NotificationInboxNotice(
          icon: Icons.cloud_off_outlined,
          message: copy.inboxOffline,
          onRetry: controller.reload,
        ),
      InboxPhase.refused => NotificationInboxNotice(
          icon: Icons.lock_outline,
          message: copy.inboxRefused,
        ),
      InboxPhase.failed => NotificationInboxNotice(
          icon: Icons.error_outline,
          message: copy.inboxFailed,
          onRetry: controller.reload,
        ),
      InboxPhase.ready =>
        controller.items.isEmpty && controller.nextCursor == null
            ? NotificationInboxNotice(
                icon: Icons.inbox_outlined,
                message: copy.inboxEmpty,
              )
            : _list(context),
    };
  }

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
                  child: Text(context.inboxL10n.inboxUnreadCount(unread)),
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
    final copy = context.inboxL10n;
    if (controller.nextCursor == null) return const SizedBox.shrink();
    if (controller.more == MorePhase.loading) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    final problem = switch (controller.more) {
      MorePhase.failed => copy.inboxMoreFailed,
      MorePhase.offline => copy.inboxMoreOffline,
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
            child: Text(copy.inboxLoadMore),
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
          actionLabel: context.l10n.retry,
          onAction: onRetry,
          busy: busy,
        ),
      );
}
