// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'committed_session_view_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const CommittedSessionViewDtoPaginationEnum
    _$committedSessionViewDtoPaginationEnum_LIVE_KEYSET =
    const CommittedSessionViewDtoPaginationEnum._('LIVE_KEYSET');

CommittedSessionViewDtoPaginationEnum
    _$committedSessionViewDtoPaginationEnumValueOf(String name) {
  switch (name) {
    case 'LIVE_KEYSET':
      return _$committedSessionViewDtoPaginationEnum_LIVE_KEYSET;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommittedSessionViewDtoPaginationEnum>
    _$committedSessionViewDtoPaginationEnumValues = BuiltSet<
        CommittedSessionViewDtoPaginationEnum>(const <CommittedSessionViewDtoPaginationEnum>[
  _$committedSessionViewDtoPaginationEnum_LIVE_KEYSET,
]);

const CommittedSessionViewDtoStatusEnum
    _$committedSessionViewDtoStatusEnum_committed =
    const CommittedSessionViewDtoStatusEnum._('committed');

CommittedSessionViewDtoStatusEnum _$committedSessionViewDtoStatusEnumValueOf(
    String name) {
  switch (name) {
    case 'committed':
      return _$committedSessionViewDtoStatusEnum_committed;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommittedSessionViewDtoStatusEnum>
    _$committedSessionViewDtoStatusEnumValues = BuiltSet<
        CommittedSessionViewDtoStatusEnum>(const <CommittedSessionViewDtoStatusEnum>[
  _$committedSessionViewDtoStatusEnum_committed,
]);

Serializer<CommittedSessionViewDtoPaginationEnum>
    _$committedSessionViewDtoPaginationEnumSerializer =
    _$CommittedSessionViewDtoPaginationEnumSerializer();
Serializer<CommittedSessionViewDtoStatusEnum>
    _$committedSessionViewDtoStatusEnumSerializer =
    _$CommittedSessionViewDtoStatusEnumSerializer();

class _$CommittedSessionViewDtoPaginationEnumSerializer
    implements PrimitiveSerializer<CommittedSessionViewDtoPaginationEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };

  @override
  final Iterable<Type> types = const <Type>[
    CommittedSessionViewDtoPaginationEnum
  ];
  @override
  final String wireName = 'CommittedSessionViewDtoPaginationEnum';

  @override
  Object serialize(
          Serializers serializers, CommittedSessionViewDtoPaginationEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommittedSessionViewDtoPaginationEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommittedSessionViewDtoPaginationEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommittedSessionViewDtoStatusEnumSerializer
    implements PrimitiveSerializer<CommittedSessionViewDtoStatusEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'committed': 'committed',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'committed': 'committed',
  };

  @override
  final Iterable<Type> types = const <Type>[CommittedSessionViewDtoStatusEnum];
  @override
  final String wireName = 'CommittedSessionViewDtoStatusEnum';

  @override
  Object serialize(
          Serializers serializers, CommittedSessionViewDtoStatusEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommittedSessionViewDtoStatusEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommittedSessionViewDtoStatusEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommittedSessionViewDto extends CommittedSessionViewDto {
  @override
  final CommittedSessionViewDtoPaginationEnum pagination;
  @override
  final String commitId;
  @override
  final String sessionId;
  @override
  final String intentId;
  @override
  final String effectId;
  @override
  final num baseRosterVersion;
  @override
  final String policyVersionId;
  @override
  final num entryCount;
  @override
  final CommittedSessionViewDtoStatusEnum status;
  @override
  final DateTime committedAt;
  @override
  final CommittedActorDto committedBy;
  @override
  final CommittedMarkVersionPageDto marks;

  factory _$CommittedSessionViewDto(
          [void Function(CommittedSessionViewDtoBuilder)? updates]) =>
      (CommittedSessionViewDtoBuilder()..update(updates))._build();

  _$CommittedSessionViewDto._(
      {required this.pagination,
      required this.commitId,
      required this.sessionId,
      required this.intentId,
      required this.effectId,
      required this.baseRosterVersion,
      required this.policyVersionId,
      required this.entryCount,
      required this.status,
      required this.committedAt,
      required this.committedBy,
      required this.marks})
      : super._();
  @override
  CommittedSessionViewDto rebuild(
          void Function(CommittedSessionViewDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CommittedSessionViewDtoBuilder toBuilder() =>
      CommittedSessionViewDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CommittedSessionViewDto &&
        pagination == other.pagination &&
        commitId == other.commitId &&
        sessionId == other.sessionId &&
        intentId == other.intentId &&
        effectId == other.effectId &&
        baseRosterVersion == other.baseRosterVersion &&
        policyVersionId == other.policyVersionId &&
        entryCount == other.entryCount &&
        status == other.status &&
        committedAt == other.committedAt &&
        committedBy == other.committedBy &&
        marks == other.marks;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, pagination.hashCode);
    _$hash = $jc(_$hash, commitId.hashCode);
    _$hash = $jc(_$hash, sessionId.hashCode);
    _$hash = $jc(_$hash, intentId.hashCode);
    _$hash = $jc(_$hash, effectId.hashCode);
    _$hash = $jc(_$hash, baseRosterVersion.hashCode);
    _$hash = $jc(_$hash, policyVersionId.hashCode);
    _$hash = $jc(_$hash, entryCount.hashCode);
    _$hash = $jc(_$hash, status.hashCode);
    _$hash = $jc(_$hash, committedAt.hashCode);
    _$hash = $jc(_$hash, committedBy.hashCode);
    _$hash = $jc(_$hash, marks.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommittedSessionViewDto')
          ..add('pagination', pagination)
          ..add('commitId', commitId)
          ..add('sessionId', sessionId)
          ..add('intentId', intentId)
          ..add('effectId', effectId)
          ..add('baseRosterVersion', baseRosterVersion)
          ..add('policyVersionId', policyVersionId)
          ..add('entryCount', entryCount)
          ..add('status', status)
          ..add('committedAt', committedAt)
          ..add('committedBy', committedBy)
          ..add('marks', marks))
        .toString();
  }
}

class CommittedSessionViewDtoBuilder
    implements
        Builder<CommittedSessionViewDto, CommittedSessionViewDtoBuilder> {
  _$CommittedSessionViewDto? _$v;

  CommittedSessionViewDtoPaginationEnum? _pagination;
  CommittedSessionViewDtoPaginationEnum? get pagination => _$this._pagination;
  set pagination(CommittedSessionViewDtoPaginationEnum? pagination) =>
      _$this._pagination = pagination;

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

  num? _baseRosterVersion;
  num? get baseRosterVersion => _$this._baseRosterVersion;
  set baseRosterVersion(num? baseRosterVersion) =>
      _$this._baseRosterVersion = baseRosterVersion;

  String? _policyVersionId;
  String? get policyVersionId => _$this._policyVersionId;
  set policyVersionId(String? policyVersionId) =>
      _$this._policyVersionId = policyVersionId;

  num? _entryCount;
  num? get entryCount => _$this._entryCount;
  set entryCount(num? entryCount) => _$this._entryCount = entryCount;

  CommittedSessionViewDtoStatusEnum? _status;
  CommittedSessionViewDtoStatusEnum? get status => _$this._status;
  set status(CommittedSessionViewDtoStatusEnum? status) =>
      _$this._status = status;

  DateTime? _committedAt;
  DateTime? get committedAt => _$this._committedAt;
  set committedAt(DateTime? committedAt) => _$this._committedAt = committedAt;

  CommittedActorDtoBuilder? _committedBy;
  CommittedActorDtoBuilder get committedBy =>
      _$this._committedBy ??= CommittedActorDtoBuilder();
  set committedBy(CommittedActorDtoBuilder? committedBy) =>
      _$this._committedBy = committedBy;

  CommittedMarkVersionPageDtoBuilder? _marks;
  CommittedMarkVersionPageDtoBuilder get marks =>
      _$this._marks ??= CommittedMarkVersionPageDtoBuilder();
  set marks(CommittedMarkVersionPageDtoBuilder? marks) => _$this._marks = marks;

  CommittedSessionViewDtoBuilder() {
    CommittedSessionViewDto._defaults(this);
  }

  CommittedSessionViewDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _pagination = $v.pagination;
      _commitId = $v.commitId;
      _sessionId = $v.sessionId;
      _intentId = $v.intentId;
      _effectId = $v.effectId;
      _baseRosterVersion = $v.baseRosterVersion;
      _policyVersionId = $v.policyVersionId;
      _entryCount = $v.entryCount;
      _status = $v.status;
      _committedAt = $v.committedAt;
      _committedBy = $v.committedBy.toBuilder();
      _marks = $v.marks.toBuilder();
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CommittedSessionViewDto other) {
    _$v = other as _$CommittedSessionViewDto;
  }

  @override
  void update(void Function(CommittedSessionViewDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CommittedSessionViewDto build() => _build();

  _$CommittedSessionViewDto _build() {
    _$CommittedSessionViewDto _$result;
    try {
      _$result = _$v ??
          _$CommittedSessionViewDto._(
            pagination: BuiltValueNullFieldError.checkNotNull(
                pagination, r'CommittedSessionViewDto', 'pagination'),
            commitId: BuiltValueNullFieldError.checkNotNull(
                commitId, r'CommittedSessionViewDto', 'commitId'),
            sessionId: BuiltValueNullFieldError.checkNotNull(
                sessionId, r'CommittedSessionViewDto', 'sessionId'),
            intentId: BuiltValueNullFieldError.checkNotNull(
                intentId, r'CommittedSessionViewDto', 'intentId'),
            effectId: BuiltValueNullFieldError.checkNotNull(
                effectId, r'CommittedSessionViewDto', 'effectId'),
            baseRosterVersion: BuiltValueNullFieldError.checkNotNull(
                baseRosterVersion,
                r'CommittedSessionViewDto',
                'baseRosterVersion'),
            policyVersionId: BuiltValueNullFieldError.checkNotNull(
                policyVersionId, r'CommittedSessionViewDto', 'policyVersionId'),
            entryCount: BuiltValueNullFieldError.checkNotNull(
                entryCount, r'CommittedSessionViewDto', 'entryCount'),
            status: BuiltValueNullFieldError.checkNotNull(
                status, r'CommittedSessionViewDto', 'status'),
            committedAt: BuiltValueNullFieldError.checkNotNull(
                committedAt, r'CommittedSessionViewDto', 'committedAt'),
            committedBy: committedBy.build(),
            marks: marks.build(),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'committedBy';
        committedBy.build();
        _$failedField = 'marks';
        marks.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'CommittedSessionViewDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
