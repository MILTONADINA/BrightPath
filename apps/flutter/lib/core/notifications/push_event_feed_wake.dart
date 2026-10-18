import 'package:flutter/foundation.dart';

VoidCallback? _wakeEventFeed;

/// Wires push delivery to the canonical app-level reconciliation loop.
void configurePushEventFeedWake(VoidCallback wake) => _wakeEventFeed = wake;

/// Push is never data; it only asks the durable feed to poll immediately.
void wakeEventFeedFromPush() => _wakeEventFeed?.call();
