// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'events_controller_list200_response.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$EventsControllerList200Response
    extends EventsControllerList200Response {
  @override
  final bool success;
  @override
  final EventFeedResponseDto data;
  @override
  final String? message;
  @override
  final BrightPathResponseMeta? meta;

  factory _$EventsControllerList200Response(
          [void Function(EventsControllerList200ResponseBuilder)? updates]) =>
      (EventsControllerList200ResponseBuilder()..update(updates))._build();

  _$EventsControllerList200Response._(
      {required this.success, required this.data, this.message, this.meta})
      : super._();
  @override
  EventsControllerList200Response rebuild(
          void Function(EventsControllerList200ResponseBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  EventsControllerList200ResponseBuilder toBuilder() =>
      EventsControllerList200ResponseBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is EventsControllerList200Response &&
        success == other.success &&
        data == other.data &&
        message == other.message &&
        meta == other.meta;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, success.hashCode);
    _$hash = $jc(_$hash, data.hashCode);
    _$hash = $jc(_$hash, message.hashCode);
    _$hash = $jc(_$hash, meta.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'EventsControllerList200Response')
          ..add('success', success)
          ..add('data', data)
          ..add('message', message)
          ..add('meta', meta))
        .toString();
  }
}

class EventsControllerList200ResponseBuilder
    implements
        Builder<EventsControllerList200Response,
            EventsControllerList200ResponseBuilder> {
  _$EventsControllerList200Response? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  EventFeedResponseDtoBuilder? _data;
  EventFeedResponseDtoBuilder get data =>
      _$this._data ??= EventFeedResponseDtoBuilder();
  set data(EventFeedResponseDtoBuilder? data) => _$this._data = data;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  BrightPathResponseMetaBuilder? _meta;
  BrightPathResponseMetaBuilder get meta =>
      _$this._meta ??= BrightPathResponseMetaBuilder();
  set meta(BrightPathResponseMetaBuilder? meta) => _$this._meta = meta;

  EventsControllerList200ResponseBuilder() {
    EventsControllerList200Response._defaults(this);
  }

  EventsControllerList200ResponseBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _success = $v.success;
      _data = $v.data.toBuilder();
      _message = $v.message;
      _meta = $v.meta?.toBuilder();
      _$v = null;
    }
    return this;
  }

  @override
  void replace(EventsControllerList200Response other) {
    _$v = other as _$EventsControllerList200Response;
  }

  @override
  void update(void Function(EventsControllerList200ResponseBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  EventsControllerList200Response build() => _build();

  _$EventsControllerList200Response _build() {
    _$EventsControllerList200Response _$result;
    try {
      _$result = _$v ??
          _$EventsControllerList200Response._(
            success: BuiltValueNullFieldError.checkNotNull(
                success, r'EventsControllerList200Response', 'success'),
            data: data.build(),
            message: message,
            meta: _meta?.build(),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'data';
        data.build();

        _$failedField = 'meta';
        _meta?.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'EventsControllerList200Response', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
