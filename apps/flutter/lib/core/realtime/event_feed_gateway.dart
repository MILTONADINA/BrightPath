import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_client.dart';
import 'durable_event_feed.dart';
import 'durable_event_models.dart';

/// Authenticated NestJS transport for the durable event feed.
class NestEventFeedGateway {
  const NestEventFeedGateway(this._api);

  final ApiClient _api;

  Future<DurableEventPage> fetch({String? after, int limit = 25}) async {
    final response = await _api.listDurableEvents(after: after, limit: limit);
    final envelope = response.data;
    if (envelope == null || !envelope.success) {
      throw const FormatException('Event feed response was not successful');
    }
    return DurableEventPage.fromDto(envelope.data);
  }
}

/// Principal-scoped persistence for an opaque, integrity-protected cursor.
///
/// The cursor grants no authority and contains no readable tenant volume. It
/// belongs in lightweight preferences rather than the structured SQLite data
/// model; the backend still reauthorizes every use.
class SharedPreferencesEventCursorStore implements EventCursorStore {
  SharedPreferencesEventCursorStore({
    required String tenantId,
    required String userId,
    Future<SharedPreferences> Function()? preferences,
  })  : _key = 'brightpath_event_cursor_v1_${tenantId}_$userId',
        _preferences = preferences ?? SharedPreferences.getInstance;

  static final RegExp _validCursor = RegExp(r'^[A-Za-z0-9_-]{1,512}$');

  final String _key;
  final Future<SharedPreferences> Function() _preferences;

  @override
  Future<String?> read() async {
    final prefs = await _preferences();
    final cursor = prefs.getString(_key);
    if (cursor == null || _validCursor.hasMatch(cursor)) return cursor;
    await prefs.remove(_key);
    return null;
  }

  @override
  Future<void> write(String cursor) async {
    if (!_validCursor.hasMatch(cursor)) {
      throw const FormatException('Refusing to persist a malformed cursor');
    }
    final written = await (await _preferences()).setString(_key, cursor);
    if (!written) throw StateError('Could not checkpoint the event cursor');
  }
}
