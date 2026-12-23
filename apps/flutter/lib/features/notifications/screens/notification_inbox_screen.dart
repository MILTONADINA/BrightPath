import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../domain/notification_feed.dart';
import '../providers/notification_feed_provider.dart';
import '../providers/notification_inbox_controller.dart';
import '../widgets/notification_inbox_body.dart';
import '../widgets/notification_inbox_copy.dart';

/// The caller's notification inbox (features/feature-09 NI-5 to NI-8).
///
/// Not mounted by this folder: the router owner adds the route under the
/// existing admission boundary.
class NotificationInboxScreen extends ConsumerWidget {
  const NotificationInboxScreen({this.onOpen, super.key});

  /// Defaults to pushing the route on the app router.
  final void Function(String route)? onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feed = ref.watch(notificationFeedProvider);
    if (!feed.isAvailable) {
      return Scaffold(
        appBar: AppBar(title: const Text(NotificationInboxCopy.title)),
        body: const SafeArea(
          child: NotificationInboxNotice(
            icon: Icons.do_not_disturb_on_outlined,
            message: NotificationInboxCopy.unavailable,
            detail: NotificationInboxCopy.unavailableDetail,
          ),
        ),
      );
    }
    return _Inbox(
      // A new feed is a new session: nothing held for the old one survives.
      key: ObjectKey(feed),
      feed: feed,
      onOpen: onOpen ?? (route) => unawaited(context.push<void>(route)),
    );
  }
}

class _Inbox extends StatefulWidget {
  const _Inbox({required this.feed, required this.onOpen, super.key});

  final NotificationFeed feed;
  final void Function(String route) onOpen;

  @override
  State<_Inbox> createState() => _InboxState();
}

class _InboxState extends State<_Inbox> {
  late final NotificationInboxController _controller =
      NotificationInboxController(widget.feed);

  @override
  void initState() {
    super.initState();
    unawaited(_controller.reload());
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: _controller,
        builder: (context, _) => Scaffold(
          appBar: AppBar(
            title: const Text(NotificationInboxCopy.title),
            actions: [
              if (_controller.phase == InboxPhase.ready)
                IconButton(
                  icon: const Icon(Icons.refresh),
                  tooltip: NotificationInboxCopy.refresh,
                  onPressed: _controller.reload,
                ),
            ],
          ),
          body: SafeArea(
            child: NotificationInboxBody(
              controller: _controller,
              onOpen: widget.onOpen,
            ),
          ),
        ),
      );
}
