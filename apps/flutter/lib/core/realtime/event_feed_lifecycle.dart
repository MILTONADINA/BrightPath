import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../offline/connectivity_monitor.dart';
import 'event_feed_provider.dart';

/// Pauses the app-level feed outside the foreground and wakes it on resume.
class EventFeedLifecycle extends ConsumerStatefulWidget {
  const EventFeedLifecycle({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<EventFeedLifecycle> createState() => _EventFeedLifecycleState();
}

class _EventFeedLifecycleState extends ConsumerState<EventFeedLifecycle>
    with WidgetsBindingObserver {
  AppLifecycleState? _state;

  @override
  void initState() {
    super.initState();
    _state = WidgetsBinding.instance.lifecycleState;
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _state = state;
    ref.read(durableEventFeedProvider)?.setForeground(
          state == AppLifecycleState.resumed,
        );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final feed = ref.watch(durableEventFeedProvider);
    if (feed != null) {
      feed.setOnline(ref.watch(isOnlineProvider));
      feed.setForeground(
        _state == null || _state == AppLifecycleState.resumed,
      );
      feed.start();
    }
    return widget.child;
  }
}
