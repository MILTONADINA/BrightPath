// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_session_controller_bind200_response.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NativeSessionControllerBind200Response
    extends NativeSessionControllerBind200Response {
  @override
  final bool success;
  @override
  final NativeBindResponseDto data;
  @override
  final String? message;
  @override
  final BrightPathResponseMeta? meta;

  factory _$NativeSessionControllerBind200Response(
          [void Function(NativeSessionControllerBind200ResponseBuilder)?
              updates]) =>
      (NativeSessionControllerBind200ResponseBuilder()..update(updates))
          ._build();

  _$NativeSessionControllerBind200Response._(
      {required this.success, required this.data, this.message, this.meta})
      : super._();
  @override
  NativeSessionControllerBind200Response rebuild(
          void Function(NativeSessionControllerBind200ResponseBuilder)
              updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeSessionControllerBind200ResponseBuilder toBuilder() =>
      NativeSessionControllerBind200ResponseBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeSessionControllerBind200Response &&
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
            r'NativeSessionControllerBind200Response')
          ..add('success', success)
          ..add('data', data)
          ..add('message', message)
          ..add('meta', meta))
        .toString();
  }
}

class NativeSessionControllerBind200ResponseBuilder
    implements
        Builder<NativeSessionControllerBind200Response,
            NativeSessionControllerBind200ResponseBuilder> {
  _$NativeSessionControllerBind200Response? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  NativeBindResponseDtoBuilder? _data;
  NativeBindResponseDtoBuilder get data =>
      _$this._data ??= NativeBindResponseDtoBuilder();
  set data(NativeBindResponseDtoBuilder? data) => _$this._data = data;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  BrightPathResponseMetaBuilder? _meta;
  BrightPathResponseMetaBuilder get meta =>
      _$this._meta ??= BrightPathResponseMetaBuilder();
  set meta(BrightPathResponseMetaBuilder? meta) => _$this._meta = meta;

  NativeSessionControllerBind200ResponseBuilder() {
    NativeSessionControllerBind200Response._defaults(this);
  }

  NativeSessionControllerBind200ResponseBuilder get _$this {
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
  void replace(NativeSessionControllerBind200Response other) {
    _$v = other as _$NativeSessionControllerBind200Response;
  }

  @override
  void update(
      void Function(NativeSessionControllerBind200ResponseBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeSessionControllerBind200Response build() => _build();

  _$NativeSessionControllerBind200Response _build() {
    _$NativeSessionControllerBind200Response _$result;
    try {
      _$result = _$v ??
          _$NativeSessionControllerBind200Response._(
            success: BuiltValueNullFieldError.checkNotNull(
                success, r'NativeSessionControllerBind200Response', 'success'),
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
            r'NativeSessionControllerBind200Response',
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
