// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_commit_view_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const AttendanceCommitViewDtoStatusEnum
    _$attendanceCommitViewDtoStatusEnum_committed =
    const AttendanceCommitViewDtoStatusEnum._('committed');

AttendanceCommitViewDtoStatusEnum _$attendanceCommitViewDtoStatusEnumValueOf(
    String name) {
  switch (name) {
    case 'committed':
      return _$attendanceCommitViewDtoStatusEnum_committed;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<AttendanceCommitViewDtoStatusEnum>
    _$attendanceCommitViewDtoStatusEnumValues = BuiltSet<
        AttendanceCommitViewDtoStatusEnum>(const <AttendanceCommitViewDtoStatusEnum>[
  _$attendanceCommitViewDtoStatusEnum_committed,
]);

Serializer<AttendanceCommitViewDtoStatusEnum>
    _$attendanceCommitViewDtoStatusEnumSerializer =
    _$AttendanceCommitViewDtoStatusEnumSerializer();

class _$AttendanceCommitViewDtoStatusEnumSerializer
    implements PrimitiveSerializer<AttendanceCommitViewDtoStatusEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'committed': 'committed',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'committed': 'committed',
  };

  @override
  final Iterable<Type> types = const <Type>[AttendanceCommitViewDtoStatusEnum];
  @override
  final String wireName = 'AttendanceCommitViewDtoStatusEnum';

  @override
  Object serialize(
          Serializers serializers, AttendanceCommitViewDtoStatusEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  AttendanceCommitViewDtoStatusEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      AttendanceCommitViewDtoStatusEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$AttendanceCommitViewDto extends AttendanceCommitViewDto {
  @override
  final String commitId;
  @override
  final String sessionId;
  @override
  final String intentId;
  @override
  final String effectId;
  @override
  final int baseRosterVersion;
  @override
  final String policyVersionId;
  @override
  final int entryCount;
  @override
  final AttendanceCommitViewDtoStatusEnum status;
  @override
  final DateTime committedAt;

  factory _$AttendanceCommitViewDto(
          [void Function(AttendanceCommitViewDtoBuilder)? updates]) =>
      (AttendanceCommitViewDtoBuilder()..update(updates))._build();

  _$AttendanceCommitViewDto._(
      {required this.commitId,
      required this.sessionId,
      required this.intentId,
      required this.effectId,
      required this.baseRosterVersion,
      required this.policyVersionId,
      required this.entryCount,
      required this.status,
      required this.committedAt})
      : super._();
  @override
  AttendanceCommitViewDto rebuild(
          void Function(AttendanceCommitViewDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  AttendanceCommitViewDtoBuilder toBuilder() =>
      AttendanceCommitViewDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is AttendanceCommitViewDto &&
        commitId == other.commitId &&
        sessionId == other.sessionId &&
        intentId == other.intentId &&
        effectId == other.effectId &&
        baseRosterVersion == other.baseRosterVersion &&
        policyVersionId == other.policyVersionId &&
        entryCount == other.entryCount &&
        status == other.status &&
        committedAt == other.committedAt;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, commitId.hashCode);
    _$hash = $jc(_$hash, sessionId.hashCode);
    _$hash = $jc(_$hash, intentId.hashCode);
    _$hash = $jc(_$hash, effectId.hashCode);
    _$hash = $jc(_$hash, baseRosterVersion.hashCode);
    _$hash = $jc(_$hash, policyVersionId.hashCode);
    _$hash = $jc(_$hash, entryCount.hashCode);
    _$hash = $jc(_$hash, status.hashCode);
    _$hash = $jc(_$hash, committedAt.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'AttendanceCommitViewDto')
          ..add('commitId', commitId)
          ..add('sessionId', sessionId)
          ..add('intentId', intentId)
          ..add('effectId', effectId)
          ..add('baseRosterVersion', baseRosterVersion)
          ..add('policyVersionId', policyVersionId)
          ..add('entryCount', entryCount)
          ..add('status', status)
          ..add('committedAt', committedAt))
        .toString();
  }
}

class AttendanceCommitViewDtoBuilder
    implements
        Builder<AttendanceCommitViewDto, AttendanceCommitViewDtoBuilder> {
  _$AttendanceCommitViewDto? _$v;

  String? _commitId;
  String? get commitId => _$this._commitId;
  set commitId(String? commitId) => _$this._commitId = commitId;

  String? _sessionId;
  String? get sessionId => _$this._sessionId;
  set sessionId(String? sessionId) => _$this._sessionId = sessionId;

  String? _intentId;
  String? get intentId => _$this._intentId;
  set intentId(String? intentId) => _$this._intentId = intentId;

  String? _effectId;
  String? get effectId => _$this._effectId;
  set effectId(String? effectId) => _$this._effectId = effectId;

  int? _baseRosterVersion;
  int? get baseRosterVersion => _$this._baseRosterVersion;
  set baseRosterVersion(int? baseRosterVersion) =>
      _$this._baseRosterVersion = baseRosterVersion;

  String? _policyVersionId;
  String? get policyVersionId => _$this._policyVersionId;
  set policyVersionId(String? policyVersionId) =>
      _$this._policyVersionId = policyVersionId;

  int? _entryCount;
  int? get entryCount => _$this._entryCount;
  set entryCount(int? entryCount) => _$this._entryCount = entryCount;

  AttendanceCommitViewDtoStatusEnum? _status;
  AttendanceCommitViewDtoStatusEnum? get status => _$this._status;
  set status(AttendanceCommitViewDtoStatusEnum? status) =>
      _$this._status = status;

  DateTime? _committedAt;
  DateTime? get committedAt => _$this._committedAt;
  set committedAt(DateTime? committedAt) => _$this._committedAt = committedAt;

  AttendanceCommitViewDtoBuilder() {
    AttendanceCommitViewDto._defaults(this);
  }

  AttendanceCommitViewDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _commitId = $v.commitId;
      _sessionId = $v.sessionId;
      _intentId = $v.intentId;
      _effectId = $v.effectId;
      _baseRosterVersion = $v.baseRosterVersion;
      _policyVersionId = $v.policyVersionId;
      _entryCount = $v.entryCount;
      _status = $v.status;
      _committedAt = $v.committedAt;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(AttendanceCommitViewDto other) {
    _$v = other as _$AttendanceCommitViewDto;
  }

  @override
  void update(void Function(AttendanceCommitViewDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  AttendanceCommitViewDto build() => _build();

  _$AttendanceCommitViewDto _build() {
    final _$result = _$v ??
        _$AttendanceCommitViewDto._(
          commitId: BuiltValueNullFieldError.checkNotNull(
              commitId, r'AttendanceCommitViewDto', 'commitId'),
          sessionId: BuiltValueNullFieldError.checkNotNull(
              sessionId, r'AttendanceCommitViewDto', 'sessionId'),
          intentId: BuiltValueNullFieldError.checkNotNull(
              intentId, r'AttendanceCommitViewDto', 'intentId'),
          effectId: BuiltValueNullFieldError.checkNotNull(
              effectId, r'AttendanceCommitViewDto', 'effectId'),
          baseRosterVersion: BuiltValueNullFieldError.checkNotNull(
              baseRosterVersion,
              r'AttendanceCommitViewDto',
              'baseRosterVersion'),
          policyVersionId: BuiltValueNullFieldError.checkNotNull(
              policyVersionId, r'AttendanceCommitViewDto', 'policyVersionId'),
          entryCount: BuiltValueNullFieldError.checkNotNull(
              entryCount, r'AttendanceCommitViewDto', 'entryCount'),
          status: BuiltValueNullFieldError.checkNotNull(
              status, r'AttendanceCommitViewDto', 'status'),
          committedAt: BuiltValueNullFieldError.checkNotNull(
              committedAt, r'AttendanceCommitViewDto', 'committedAt'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
