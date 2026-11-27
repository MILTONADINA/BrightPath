// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_feed_response_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$EventFeedResponseDto extends EventFeedResponseDto {
  @override
  final BuiltList<EventFeedItemDto> events;
  @override
  final String nextCursor;
  @override
  final bool hasMore;
  @override
  final bool resyncRequired;
  @override
  final num retryAfterMs;

  factory _$EventFeedResponseDto(
          [void Function(EventFeedResponseDtoBuilder)? updates]) =>
      (EventFeedResponseDtoBuilder()..update(updates))._build();

  _$EventFeedResponseDto._(
      {required this.events,
      required this.nextCursor,
      required this.hasMore,
      required this.resyncRequired,
      required this.retryAfterMs})
      : super._();
  @override
  EventFeedResponseDto rebuild(
          void Function(EventFeedResponseDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  EventFeedResponseDtoBuilder toBuilder() =>
      EventFeedResponseDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is EventFeedResponseDto &&
        events == other.events &&
        nextCursor == other.nextCursor &&
        hasMore == other.hasMore &&
        resyncRequired == other.resyncRequired &&
        retryAfterMs == other.retryAfterMs;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, events.hashCode);
    _$hash = $jc(_$hash, nextCursor.hashCode);
    _$hash = $jc(_$hash, hasMore.hashCode);
    _$hash = $jc(_$hash, resyncRequired.hashCode);
    _$hash = $jc(_$hash, retryAfterMs.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'EventFeedResponseDto')
          ..add('events', events)
          ..add('nextCursor', nextCursor)
          ..add('hasMore', hasMore)
          ..add('resyncRequired', resyncRequired)
          ..add('retryAfterMs', retryAfterMs))
        .toString();
  }
}

class EventFeedResponseDtoBuilder
    implements Builder<EventFeedResponseDto, EventFeedResponseDtoBuilder> {
  _$EventFeedResponseDto? _$v;

  ListBuilder<EventFeedItemDto>? _events;
  ListBuilder<EventFeedItemDto> get events =>
      _$this._events ??= ListBuilder<EventFeedItemDto>();
  set events(ListBuilder<EventFeedItemDto>? events) => _$this._events = events;

  String? _nextCursor;
  String? get nextCursor => _$this._nextCursor;
  set nextCursor(String? nextCursor) => _$this._nextCursor = nextCursor;

  bool? _hasMore;
  bool? get hasMore => _$this._hasMore;
  set hasMore(bool? hasMore) => _$this._hasMore = hasMore;

  bool? _resyncRequired;
  bool? get resyncRequired => _$this._resyncRequired;
  set resyncRequired(bool? resyncRequired) =>
      _$this._resyncRequired = resyncRequired;

  num? _retryAfterMs;
  num? get retryAfterMs => _$this._retryAfterMs;
  set retryAfterMs(num? retryAfterMs) => _$this._retryAfterMs = retryAfterMs;

  EventFeedResponseDtoBuilder() {
    EventFeedResponseDto._defaults(this);
  }

  EventFeedResponseDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _events = $v.events.toBuilder();
      _nextCursor = $v.nextCursor;
      _hasMore = $v.hasMore;
      _resyncRequired = $v.resyncRequired;
      _retryAfterMs = $v.retryAfterMs;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(EventFeedResponseDto other) {
    _$v = other as _$EventFeedResponseDto;
  }

  @override
  void update(void Function(EventFeedResponseDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  EventFeedResponseDto build() => _build();

  _$EventFeedResponseDto _build() {
    _$EventFeedResponseDto _$result;
    try {
      _$result = _$v ??
          _$EventFeedResponseDto._(
            events: events.build(),
            nextCursor: BuiltValueNullFieldError.checkNotNull(
                nextCursor, r'EventFeedResponseDto', 'nextCursor'),
            hasMore: BuiltValueNullFieldError.checkNotNull(
                hasMore, r'EventFeedResponseDto', 'hasMore'),
            resyncRequired: BuiltValueNullFieldError.checkNotNull(
                resyncRequired, r'EventFeedResponseDto', 'resyncRequired'),
            retryAfterMs: BuiltValueNullFieldError.checkNotNull(
                retryAfterMs, r'EventFeedResponseDto', 'retryAfterMs'),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'events';
        events.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'EventFeedResponseDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
