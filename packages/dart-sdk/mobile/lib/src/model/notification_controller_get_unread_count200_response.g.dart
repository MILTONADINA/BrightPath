// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_controller_get_unread_count200_response.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NotificationControllerGetUnreadCount200Response
    extends NotificationControllerGetUnreadCount200Response {
  @override
  final bool success;
  @override
  final NotificationUnreadCountDto data;
  @override
  final String? message;
  @override
  final BrightPathResponseMeta? meta;

  factory _$NotificationControllerGetUnreadCount200Response(
          [void Function(
                  NotificationControllerGetUnreadCount200ResponseBuilder)?
              updates]) =>
      (NotificationControllerGetUnreadCount200ResponseBuilder()
            ..update(updates))
          ._build();

  _$NotificationControllerGetUnreadCount200Response._(
      {required this.success, required this.data, this.message, this.meta})
      : super._();
  @override
  NotificationControllerGetUnreadCount200Response rebuild(
          void Function(NotificationControllerGetUnreadCount200ResponseBuilder)
              updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationControllerGetUnreadCount200ResponseBuilder toBuilder() =>
      NotificationControllerGetUnreadCount200ResponseBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationControllerGetUnreadCount200Response &&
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
    return (newBuiltValueToStringHelper(
            r'NotificationControllerGetUnreadCount200Response')
          ..add('success', success)
          ..add('data', data)
          ..add('message', message)
          ..add('meta', meta))
        .toString();
  }
}

class NotificationControllerGetUnreadCount200ResponseBuilder
    implements
        Builder<NotificationControllerGetUnreadCount200Response,
            NotificationControllerGetUnreadCount200ResponseBuilder> {
  _$NotificationControllerGetUnreadCount200Response? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  NotificationUnreadCountDtoBuilder? _data;
  NotificationUnreadCountDtoBuilder get data =>
      _$this._data ??= NotificationUnreadCountDtoBuilder();
  set data(NotificationUnreadCountDtoBuilder? data) => _$this._data = data;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  BrightPathResponseMetaBuilder? _meta;
  BrightPathResponseMetaBuilder get meta =>
      _$this._meta ??= BrightPathResponseMetaBuilder();
  set meta(BrightPathResponseMetaBuilder? meta) => _$this._meta = meta;

  NotificationControllerGetUnreadCount200ResponseBuilder() {
    NotificationControllerGetUnreadCount200Response._defaults(this);
  }

  NotificationControllerGetUnreadCount200ResponseBuilder get _$this {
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
  void replace(NotificationControllerGetUnreadCount200Response other) {
    _$v = other as _$NotificationControllerGetUnreadCount200Response;
  }

  @override
  void update(
      void Function(NotificationControllerGetUnreadCount200ResponseBuilder)?
          updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationControllerGetUnreadCount200Response build() => _build();

  _$NotificationControllerGetUnreadCount200Response _build() {
    _$NotificationControllerGetUnreadCount200Response _$result;
    try {
      _$result = _$v ??
          _$NotificationControllerGetUnreadCount200Response._(
            success: BuiltValueNullFieldError.checkNotNull(success,
                r'NotificationControllerGetUnreadCount200Response', 'success'),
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
            r'NotificationControllerGetUnreadCount200Response',
            _$failedField,
            e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
