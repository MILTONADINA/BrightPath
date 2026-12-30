// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_session_controller_logout200_response.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NativeSessionControllerLogout200Response
    extends NativeSessionControllerLogout200Response {
  @override
  final bool success;
  @override
  final NativeRevocationResponseDto data;
  @override
  final String? message;
  @override
  final BrightPathResponseMeta? meta;

  factory _$NativeSessionControllerLogout200Response(
          [void Function(NativeSessionControllerLogout200ResponseBuilder)?
              updates]) =>
      (NativeSessionControllerLogout200ResponseBuilder()..update(updates))
          ._build();

  _$NativeSessionControllerLogout200Response._(
      {required this.success, required this.data, this.message, this.meta})
      : super._();
  @override
  NativeSessionControllerLogout200Response rebuild(
          void Function(NativeSessionControllerLogout200ResponseBuilder)
              updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeSessionControllerLogout200ResponseBuilder toBuilder() =>
      NativeSessionControllerLogout200ResponseBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeSessionControllerLogout200Response &&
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
            r'NativeSessionControllerLogout200Response')
          ..add('success', success)
          ..add('data', data)
          ..add('message', message)
          ..add('meta', meta))
        .toString();
  }
}

class NativeSessionControllerLogout200ResponseBuilder
    implements
        Builder<NativeSessionControllerLogout200Response,
            NativeSessionControllerLogout200ResponseBuilder> {
  _$NativeSessionControllerLogout200Response? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  NativeRevocationResponseDtoBuilder? _data;
  NativeRevocationResponseDtoBuilder get data =>
      _$this._data ??= NativeRevocationResponseDtoBuilder();
  set data(NativeRevocationResponseDtoBuilder? data) => _$this._data = data;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  BrightPathResponseMetaBuilder? _meta;
  BrightPathResponseMetaBuilder get meta =>
      _$this._meta ??= BrightPathResponseMetaBuilder();
  set meta(BrightPathResponseMetaBuilder? meta) => _$this._meta = meta;

  NativeSessionControllerLogout200ResponseBuilder() {
    NativeSessionControllerLogout200Response._defaults(this);
  }

  NativeSessionControllerLogout200ResponseBuilder get _$this {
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
  void replace(NativeSessionControllerLogout200Response other) {
    _$v = other as _$NativeSessionControllerLogout200Response;
  }

  @override
  void update(
      void Function(NativeSessionControllerLogout200ResponseBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeSessionControllerLogout200Response build() => _build();

  _$NativeSessionControllerLogout200Response _build() {
    _$NativeSessionControllerLogout200Response _$result;
    try {
      _$result = _$v ??
          _$NativeSessionControllerLogout200Response._(
            success: BuiltValueNullFieldError.checkNotNull(success,
                r'NativeSessionControllerLogout200Response', 'success'),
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
            r'NativeSessionControllerLogout200Response',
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
