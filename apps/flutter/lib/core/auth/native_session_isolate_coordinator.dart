part of 'native_session_isolate_mutex.dart';

/// Memory-only hand-off between consecutive lease holders: the refresh token
/// the holder persisted and the access token the provider issued with it.
class _Handoff {
  const _Handoff(this.refresh, this.access);

  factory _Handoff.decode(List<dynamic> m) => _Handoff(
        m.length > 1 && m[1] is String ? m[1] as String : null,
        m.length > 2 && m[2] is String ? m[2] as String : null,
      );

  final String? refresh;
  final String? access;

  bool get present => refresh != null && access != null;

  List<String?> encode() => [refresh, access];
}

/// The actor behind the registered name. FIFO; one owner at a time; a lease
/// that is never released (killed isolate) expires after
/// [NativeSessionIsolateMutex.leaseTimeout].
class _Coordinator {
  _Coordinator(this._raw);

  final RawReceivePort _raw;
  final Queue<(Capability, void Function(_Handoff))> _waiting = Queue();
  Capability? _owner;
  Timer? _lease;
  _Handoff _last = const _Handoff(null, null);

  /// Only requests that were already queued when the hand-off was published
  /// (true waiters, ADR-012 4.4) receive it; a later acquirer gets nothing.
  final Set<Capability> _eligible = {};

  SendPort get port => _raw.sendPort;

  bool get busy => _owner != null || _waiting.isNotEmpty;

  Future<_Handoff?> acquire(Capability token) {
    final granted = Completer<_Handoff?>();
    _waiting.add((token, granted.complete));
    _grantNext();
    return granted.future;
  }

  void handle(dynamic m) {
    if (m is! List || m.length < 2 || m[1] is! Capability) return;
    final token = m[1] as Capability;
    if (m[0] == 'acquire' && m.length == 3 && m[2] is SendPort) {
      final reply = m[2] as SendPort;
      _waiting.add((token, (h) => reply.send(['grant', ...h.encode()])));
      _grantNext();
    } else if (m[0] == 'release') {
      release(token, _Handoff.decode(m.sublist(1)));
    } else if (m[0] == 'cancel') {
      cancel(token);
    }
  }

  void release(Capability token, _Handoff handoff) {
    if (token != _owner) return;
    if (handoff.present) {
      _last = handoff;
      _eligible
        ..clear()
        ..addAll(_waiting.map((w) => w.$1));
    }
    _expire(token);
  }

  void cancel(Capability token) {
    _waiting.removeWhere((w) => w.$1 == token);
    _eligible.remove(token);
    if (token == _owner) _expire(token);
    _keepAlive();
  }

  void _expire(Capability token) {
    if (token != _owner) return;
    _lease?.cancel();
    _owner = null;
    _grantNext();
  }

  void _grantNext() {
    if (_owner == null && _waiting.isNotEmpty) {
      final (token, grant) = _waiting.removeFirst();
      _owner = token;
      _lease = Zone.root.createTimer(
        NativeSessionIsolateMutex.leaseTimeout,
        () => _expire(token),
      );
      grant(
        _eligible.remove(token) ? _last : const _Handoff(null, null),
      );
    }
    _keepAlive();
  }

  void _keepAlive() => _raw.keepIsolateAlive = busy;

  void close() {
    _lease?.cancel();
    _waiting.clear();
    _eligible.clear();
    _raw.close();
  }
}
