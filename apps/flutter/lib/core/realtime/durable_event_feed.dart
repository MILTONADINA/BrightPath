import 'dart:async';
import 'dart:math';

import 'durable_event_models.dart';

typedef EventPageFetcher = Future<DurableEventPage> Function({
  String? after,
  int limit,
});
typedef EventFeedMatcher = bool Function(DurableEventHint event);
typedef EventBatchHandler = Future<void> Function(
  List<DurableEventHint> events,
);
typedef EventResyncHandler = Future<void> Function();
typedef EventFeedCancel = void Function();
typedef EventTimerFactory = Timer Function(
  Duration duration,
  void Function() callback,
);

abstract interface class EventCursorStore {
  Future<String?> read();
  Future<void> write(String cursor);
}

abstract interface class DurableEventFeed {
  EventFeedCancel subscribe({
    required EventFeedMatcher matches,
    required EventBatchHandler onEvents,
    required EventResyncHandler onResync,
  });

  void wake();
}

class _Subscriber {
  const _Subscriber(this.matches, this.onEvents, this.onResync);

  final EventFeedMatcher matches;
  final EventBatchHandler onEvents;
  final EventResyncHandler onResync;
}

/// The sole event transport loop for one authenticated tenant/user principal.
class DurableEventFeedMultiplexer implements DurableEventFeed {
  DurableEventFeedMultiplexer({
    required EventPageFetcher fetchPage,
    required EventCursorStore cursorStore,
    EventTimerFactory? timerFactory,
    Random? random,
    void Function(Object error, StackTrace stack)? onError,
  })  : _fetchPage = fetchPage,
        _cursorStore = cursorStore,
        _timerFactory = timerFactory ?? Timer.new,
        _random = random ?? Random(),
        _onError = onError;

  final EventPageFetcher _fetchPage;
  final EventCursorStore _cursorStore;
  final EventTimerFactory _timerFactory;
  final Random _random;
  final void Function(Object error, StackTrace stack)? _onError;
  final List<_Subscriber> _subscribers = [];

  Timer? _timer;
  String? _cursor;
  bool _cursorLoaded = false;
  bool _online = true;
  bool _foreground = true;
  bool _started = false;
  bool _disposed = false;
  bool _inFlight = false;
  bool _wakeAfterPoll = false;
  int _failures = 0;

  bool get _active => _online && _foreground && !_disposed;

  @override
  EventFeedCancel subscribe({
    required EventFeedMatcher matches,
    required EventBatchHandler onEvents,
    required EventResyncHandler onResync,
  }) {
    final subscriber = _Subscriber(matches, onEvents, onResync);
    _subscribers.add(subscriber);
    return () => _subscribers.remove(subscriber);
  }

  void start() {
    if (_started || _disposed) return;
    _started = true;
    if (_active) _schedule(Duration.zero);
  }

  void setOnline(bool value) {
    if (_online == value || _disposed) return;
    _online = value;
    value ? wake() : _timer?.cancel();
  }

  void setForeground(bool value) {
    if (_foreground == value || _disposed) return;
    _foreground = value;
    value ? wake() : _timer?.cancel();
  }

  @override
  void wake() {
    if (!_active || !_started) return;
    if (_inFlight) {
      _wakeAfterPoll = true;
      return;
    }
    _schedule(Duration.zero);
  }

  /// Executes one page and checkpoints only after all consumers acknowledge.
  Future<Duration> pollOnce() async {
    if (_disposed) throw StateError('Event feed is disposed');
    if (!_cursorLoaded) {
      _cursor = await _cursorStore.read();
      _cursorLoaded = true;
    }
    final bootstrap = _cursor == null;
    final page = await _fetchPage(after: _cursor, limit: 25);
    // A request may complete after backgrounding or connectivity loss. Leave
    // the prior cursor intact so the page replays when the app becomes active.
    if (!_active) return page.retryAfter;

    final subscribers = List<_Subscriber>.of(_subscribers);
    if (bootstrap || page.resyncRequired) {
      for (final subscriber in subscribers) {
        await subscriber.onResync();
        if (!_active) return page.retryAfter;
      }
    } else if (page.events.isNotEmpty) {
      for (final subscriber in subscribers) {
        final relevant = page.events.where(subscriber.matches).toList();
        if (relevant.isNotEmpty) await subscriber.onEvents(relevant);
        if (!_active) return page.retryAfter;
      }
    }

    // Idle responses renew the signed cursor without moving its logical
    // position. Avoid a persistent write every ten seconds; replaying an
    // uncheckpointed empty scan is harmless.
    if (bootstrap || page.resyncRequired || page.events.isNotEmpty) {
      await _cursorStore.write(page.nextCursor);
    }
    _cursor = page.nextCursor;
    return page.hasMore ? Duration.zero : page.retryAfter;
  }

  void _schedule(Duration delay) {
    _timer?.cancel();
    if (!_active || !_started) return;
    _timer = _timerFactory(delay, () => unawaited(_runScheduled()));
  }

  Future<void> _runScheduled() async {
    if (!_active || _inFlight) return;
    _inFlight = true;
    var delay = const Duration(seconds: 10);
    try {
      delay = await pollOnce();
      _failures = 0;
    } catch (error, stack) {
      _failures++;
      _onError?.call(error, stack);
      final seconds = min(30, 1 << min(_failures - 1, 4));
      delay = Duration(seconds: seconds, milliseconds: _random.nextInt(501));
    } finally {
      _inFlight = false;
      if (_active) {
        _schedule(_wakeAfterPoll ? Duration.zero : delay);
      }
      _wakeAfterPoll = false;
    }
  }

  void dispose() {
    if (_disposed) return;
    _disposed = true;
    _timer?.cancel();
    _subscribers.clear();
  }
}
