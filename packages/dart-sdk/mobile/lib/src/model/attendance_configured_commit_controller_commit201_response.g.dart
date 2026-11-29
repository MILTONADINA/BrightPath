// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_configured_commit_controller_commit201_response.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$AttendanceConfiguredCommitControllerCommit201Response
    extends AttendanceConfiguredCommitControllerCommit201Response {
  @override
  final bool success;
  @override
  final AttendanceCommitViewDto data;
  @override
  final String? message;
  @override
  final BrightPathResponseMeta? meta;

  factory _$AttendanceConfiguredCommitControllerCommit201Response(
          [void Function(
                  AttendanceConfiguredCommitControllerCommit201ResponseBuilder)?
              updates]) =>
      (AttendanceConfiguredCommitControllerCommit201ResponseBuilder()
            ..update(updates))
          ._build();

  _$AttendanceConfiguredCommitControllerCommit201Response._(
      {required this.success, required this.data, this.message, this.meta})
      : super._();
  @override
  AttendanceConfiguredCommitControllerCommit201Response rebuild(
          void Function(
                  AttendanceConfiguredCommitControllerCommit201ResponseBuilder)
              updates) =>
      (toBuilder()..update(updates)).build();

  @override
  AttendanceConfiguredCommitControllerCommit201ResponseBuilder toBuilder() =>
      AttendanceConfiguredCommitControllerCommit201ResponseBuilder()
        ..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is AttendanceConfiguredCommitControllerCommit201Response &&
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
            r'AttendanceConfiguredCommitControllerCommit201Response')
          ..add('success', success)
          ..add('data', data)
          ..add('message', message)
          ..add('meta', meta))
        .toString();
  }
}

class AttendanceConfiguredCommitControllerCommit201ResponseBuilder
    implements
        Builder<AttendanceConfiguredCommitControllerCommit201Response,
            AttendanceConfiguredCommitControllerCommit201ResponseBuilder> {
  _$AttendanceConfiguredCommitControllerCommit201Response? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  AttendanceCommitViewDtoBuilder? _data;
  AttendanceCommitViewDtoBuilder get data =>
      _$this._data ??= AttendanceCommitViewDtoBuilder();
  set data(AttendanceCommitViewDtoBuilder? data) => _$this._data = data;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  BrightPathResponseMetaBuilder? _meta;
  BrightPathResponseMetaBuilder get meta =>
      _$this._meta ??= BrightPathResponseMetaBuilder();
  set meta(BrightPathResponseMetaBuilder? meta) => _$this._meta = meta;

  AttendanceConfiguredCommitControllerCommit201ResponseBuilder() {
    AttendanceConfiguredCommitControllerCommit201Response._defaults(this);
  }

  AttendanceConfiguredCommitControllerCommit201ResponseBuilder get _$this {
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
  void replace(AttendanceConfiguredCommitControllerCommit201Response other) {
    _$v = other as _$AttendanceConfiguredCommitControllerCommit201Response;
  }

  @override
  void update(
      void Function(
              AttendanceConfiguredCommitControllerCommit201ResponseBuilder)?
          updates) {
    if (updates != null) updates(this);
  }

  @override
  AttendanceConfiguredCommitControllerCommit201Response build() => _build();

  _$AttendanceConfiguredCommitControllerCommit201Response _build() {
    _$AttendanceConfiguredCommitControllerCommit201Response _$result;
    try {
      _$result = _$v ??
          _$AttendanceConfiguredCommitControllerCommit201Response._(
            success: BuiltValueNullFieldError.checkNotNull(
                success,
                r'AttendanceConfiguredCommitControllerCommit201Response',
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
            r'AttendanceConfiguredCommitControllerCommit201Response',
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
