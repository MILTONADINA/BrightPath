// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_controller_get_notifications200_response.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NotificationControllerGetNotifications200Response
    extends NotificationControllerGetNotifications200Response {
  @override
  final bool success;
  @override
  final NotificationInboxPageDto data;
  @override
  final String? message;
  @override
  final BrightPathResponseMeta? meta;

  factory _$NotificationControllerGetNotifications200Response(
          [void Function(
                  NotificationControllerGetNotifications200ResponseBuilder)?
              updates]) =>
      (NotificationControllerGetNotifications200ResponseBuilder()
            ..update(updates))
          ._build();

  _$NotificationControllerGetNotifications200Response._(
      {required this.success, required this.data, this.message, this.meta})
      : super._();
  @override
  NotificationControllerGetNotifications200Response rebuild(
          void Function(
                  NotificationControllerGetNotifications200ResponseBuilder)
              updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationControllerGetNotifications200ResponseBuilder toBuilder() =>
      NotificationControllerGetNotifications200ResponseBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationControllerGetNotifications200Response &&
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
            r'NotificationControllerGetNotifications200Response')
          ..add('success', success)
          ..add('data', data)
          ..add('message', message)
          ..add('meta', meta))
        .toString();
  }
}

class NotificationControllerGetNotifications200ResponseBuilder
    implements
        Builder<NotificationControllerGetNotifications200Response,
            NotificationControllerGetNotifications200ResponseBuilder> {
  _$NotificationControllerGetNotifications200Response? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  NotificationInboxPageDtoBuilder? _data;
  NotificationInboxPageDtoBuilder get data =>
      _$this._data ??= NotificationInboxPageDtoBuilder();
  set data(NotificationInboxPageDtoBuilder? data) => _$this._data = data;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  BrightPathResponseMetaBuilder? _meta;
  BrightPathResponseMetaBuilder get meta =>
      _$this._meta ??= BrightPathResponseMetaBuilder();
  set meta(BrightPathResponseMetaBuilder? meta) => _$this._meta = meta;

  NotificationControllerGetNotifications200ResponseBuilder() {
    NotificationControllerGetNotifications200Response._defaults(this);
  }

  NotificationControllerGetNotifications200ResponseBuilder get _$this {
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
  void replace(NotificationControllerGetNotifications200Response other) {
    _$v = other as _$NotificationControllerGetNotifications200Response;
  }

  @override
  void update(
      void Function(NotificationControllerGetNotifications200ResponseBuilder)?
          updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationControllerGetNotifications200Response build() => _build();

  _$NotificationControllerGetNotifications200Response _build() {
    _$NotificationControllerGetNotifications200Response _$result;
    try {
      _$result = _$v ??
          _$NotificationControllerGetNotifications200Response._(
            success: BuiltValueNullFieldError.checkNotNull(
                success,
                r'NotificationControllerGetNotifications200Response',
                'success'),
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
            r'NotificationControllerGetNotifications200Response',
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
