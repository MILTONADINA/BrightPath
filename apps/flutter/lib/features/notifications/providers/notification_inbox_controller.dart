import 'package:flutter/foundation.dart';

import '../domain/notification_feed.dart';

enum InboxPhase { loading, ready, offline, refused, failed }

enum MorePhase { idle, loading, offline, failed }

enum MarkPhase { pending, offline, failed }

/// Screen state over one [NotificationFeed], held in memory only.
///
/// Each reload or refusal starts a new generation; an answer from an older one
/// is discarded (feature 09 NI-7).
class NotificationInboxController extends ChangeNotifier {
  NotificationInboxController(this.feed);

  static const pageSize = 25;

  final NotificationFeed feed;

  InboxPhase phase = InboxPhase.loading;
  MorePhase more = MorePhase.idle;
  List<InboxNotification> items = const [];
  String? nextCursor;
  int? unread;
  final Map<String, MarkPhase> marks = {};

  int _generation = 0;
  int _countRequest = 0;
  bool _disposed = false;

  Future<void> reload() async {
    final generation = _clear(InboxPhase.loading);
    _readCount(generation);
    final result = await _page(null);
    if (_stale(generation)) return;
    switch (result) {
      case NotificationPageLoaded():
        items = result.items;
        nextCursor = result.nextCursor;
        phase = InboxPhase.ready;
      case NotificationPageOffline():
        phase = InboxPhase.offline;
      case NotificationPageRefused():
        _clear(InboxPhase.refused);
      case NotificationPageFailed():
        phase = InboxPhase.failed;
    }
    notifyListeners();
  }

  Future<void> loadMore() async {
    final after = nextCursor;
    if (after == null || more == MorePhase.loading) return;
    final generation = _generation;
    more = MorePhase.loading;
    notifyListeners();
    final result = await _page(after);
    if (_stale(generation)) return;
    switch (result) {
      case NotificationPageLoaded():
        final held = {for (final item in items) item.id};
        items = [
          ...items,
          ...result.items.where((item) => !held.contains(item.id)),
        ];
        nextCursor = result.nextCursor;
        more = MorePhase.idle;
      case NotificationPageOffline():
        more = MorePhase.offline;
      case NotificationPageRefused():
        _clear(InboxPhase.refused);
      case NotificationPageFailed():
        more = MorePhase.failed;
    }
    notifyListeners();
  }

  Future<void> markRead(String id) async {
    if (marks[id] == MarkPhase.pending) return;
    final generation = _generation;
    marks[id] = MarkPhase.pending;
    notifyListeners();
    MarkReadOutcome outcome;
    try {
      outcome = await feed.markRead(id);
    } on Object catch (error, stack) {
      _report(error, stack);
      outcome = MarkReadOutcome.failed;
    }
    if (_stale(generation)) return;
    switch (outcome) {
      case MarkReadOutcome.read:
        marks.remove(id);
        items = [
          for (final item in items) item.id == id ? item.asRead() : item,
        ];
        unread = null;
        _readCount(generation);
      case MarkReadOutcome.offline:
        marks[id] = MarkPhase.offline;
      case MarkReadOutcome.refused:
        _clear(InboxPhase.refused);
      case MarkReadOutcome.notRecorded:
      case MarkReadOutcome.failed:
        marks[id] = MarkPhase.failed;
    }
    notifyListeners();
  }

  /// Drops every record and pending answer, and returns the new generation.
  int _clear(InboxPhase next) {
    phase = next;
    more = MorePhase.idle;
    items = const [];
    nextCursor = null;
    unread = null;
    marks.clear();
    notifyListeners();
    return ++_generation;
  }

  Future<NotificationPageResult> _page(String? after) async {
    try {
      return await feed.page(limit: pageSize, after: after);
    } on Object catch (error, stack) {
      _report(error, stack);
      return const NotificationPageFailed();
    }
  }

  Future<void> _readCount(int generation) async {
    final request = ++_countRequest;
    int? count;
    try {
      count = await feed.unreadCount();
    } on Object catch (error, stack) {
      _report(error, stack);
    }
    if (_stale(generation) || request != _countRequest) return;
    unread = count;
    notifyListeners();
  }

  /// A port answers with a result; a throw is a defect worth recording.
  void _report(Object error, StackTrace stack) => FlutterError.reportError(
        FlutterErrorDetails(
          exception: error,
          stack: stack,
          library: 'notification inbox',
        ),
      );

  bool _stale(int generation) => _disposed || generation != _generation;

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
