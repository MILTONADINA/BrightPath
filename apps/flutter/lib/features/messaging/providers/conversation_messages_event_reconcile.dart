part of 'conversation_messages_controller.dart';

extension ConversationMessagesEventReconcile on ConversationMessagesController {
  /// Coalesce hints, but never acknowledge one that arrived during an active
  /// catch-up without performing a subsequent authoritative read.
  Future<void> _requestEventReconciliation() {
    if (_disposed) return Future<void>.value();
    _eventReconcileAgain = true;
    final running = _eventReconciliation;
    if (running != null) return running;
    final next = _runEventReconciliation();
    _eventReconciliation = next;
    return next;
  }

  Future<void> _runEventReconciliation() async {
    try {
      await _initialLoadFuture;
      while (!_disposed && _eventReconcileAgain) {
        _eventReconcileAgain = false;
        if (!await _backfillLatest()) {
          throw StateError('Authoritative message catch-up failed');
        }
      }
    } finally {
      _eventReconciliation = null;
    }
  }
}
