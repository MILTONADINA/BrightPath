// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_commit_read_controller_committed200_response.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$AttendanceCommitReadControllerCommitted200Response
    extends AttendanceCommitReadControllerCommitted200Response {
  @override
  final bool success;
  @override
  final CommittedSessionViewDto data;
  @override
  final String? message;
  @override
  final BrightPathResponseMeta? meta;

  factory _$AttendanceCommitReadControllerCommitted200Response(
          [void Function(
                  AttendanceCommitReadControllerCommitted200ResponseBuilder)?
              updates]) =>
      (AttendanceCommitReadControllerCommitted200ResponseBuilder()
            ..update(updates))
          ._build();

  _$AttendanceCommitReadControllerCommitted200Response._(
      {required this.success, required this.data, this.message, this.meta})
      : super._();
  @override
  AttendanceCommitReadControllerCommitted200Response rebuild(
          void Function(
                  AttendanceCommitReadControllerCommitted200ResponseBuilder)
              updates) =>
      (toBuilder()..update(updates)).build();

  @override
  AttendanceCommitReadControllerCommitted200ResponseBuilder toBuilder() =>
      AttendanceCommitReadControllerCommitted200ResponseBuilder()
        ..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is AttendanceCommitReadControllerCommitted200Response &&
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
            r'AttendanceCommitReadControllerCommitted200Response')
          ..add('success', success)
          ..add('data', data)
          ..add('message', message)
          ..add('meta', meta))
        .toString();
  }
}

class AttendanceCommitReadControllerCommitted200ResponseBuilder
    implements
        Builder<AttendanceCommitReadControllerCommitted200Response,
            AttendanceCommitReadControllerCommitted200ResponseBuilder> {
  _$AttendanceCommitReadControllerCommitted200Response? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  CommittedSessionViewDtoBuilder? _data;
  CommittedSessionViewDtoBuilder get data =>
      _$this._data ??= CommittedSessionViewDtoBuilder();
  set data(CommittedSessionViewDtoBuilder? data) => _$this._data = data;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  BrightPathResponseMetaBuilder? _meta;
  BrightPathResponseMetaBuilder get meta =>
      _$this._meta ??= BrightPathResponseMetaBuilder();
  set meta(BrightPathResponseMetaBuilder? meta) => _$this._meta = meta;

  AttendanceCommitReadControllerCommitted200ResponseBuilder() {
    AttendanceCommitReadControllerCommitted200Response._defaults(this);
  }

  AttendanceCommitReadControllerCommitted200ResponseBuilder get _$this {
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
  void replace(AttendanceCommitReadControllerCommitted200Response other) {
    _$v = other as _$AttendanceCommitReadControllerCommitted200Response;
  }

  @override
  void update(
      void Function(AttendanceCommitReadControllerCommitted200ResponseBuilder)?
          updates) {
    if (updates != null) updates(this);
  }

  @override
  AttendanceCommitReadControllerCommitted200Response build() => _build();

  _$AttendanceCommitReadControllerCommitted200Response _build() {
    _$AttendanceCommitReadControllerCommitted200Response _$result;
    try {
      _$result = _$v ??
          _$AttendanceCommitReadControllerCommitted200Response._(
            success: BuiltValueNullFieldError.checkNotNull(
                success,
                r'AttendanceCommitReadControllerCommitted200Response',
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
            r'AttendanceCommitReadControllerCommitted200Response',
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
