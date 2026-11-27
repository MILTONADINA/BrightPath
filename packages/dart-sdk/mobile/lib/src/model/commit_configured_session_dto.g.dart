// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'commit_configured_session_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$CommitConfiguredSessionDto extends CommitConfiguredSessionDto {
  @override
  final String intentId;
  @override
  final num baseRosterVersion;
  @override
  final String policyVersionId;
  @override
  final BuiltList<CommitMarkDto> marks;

  factory _$CommitConfiguredSessionDto(
          [void Function(CommitConfiguredSessionDtoBuilder)? updates]) =>
      (CommitConfiguredSessionDtoBuilder()..update(updates))._build();

  _$CommitConfiguredSessionDto._(
      {required this.intentId,
      required this.baseRosterVersion,
      required this.policyVersionId,
      required this.marks})
      : super._();
  @override
  CommitConfiguredSessionDto rebuild(
          void Function(CommitConfiguredSessionDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CommitConfiguredSessionDtoBuilder toBuilder() =>
      CommitConfiguredSessionDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CommitConfiguredSessionDto &&
        intentId == other.intentId &&
        baseRosterVersion == other.baseRosterVersion &&
        policyVersionId == other.policyVersionId &&
        marks == other.marks;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, intentId.hashCode);
    _$hash = $jc(_$hash, baseRosterVersion.hashCode);
    _$hash = $jc(_$hash, policyVersionId.hashCode);
    _$hash = $jc(_$hash, marks.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommitConfiguredSessionDto')
          ..add('intentId', intentId)
          ..add('baseRosterVersion', baseRosterVersion)
          ..add('policyVersionId', policyVersionId)
          ..add('marks', marks))
        .toString();
  }
}

class CommitConfiguredSessionDtoBuilder
    implements
        Builder<CommitConfiguredSessionDto, CommitConfiguredSessionDtoBuilder> {
  _$CommitConfiguredSessionDto? _$v;

  String? _intentId;
  String? get intentId => _$this._intentId;
  set intentId(String? intentId) => _$this._intentId = intentId;

  num? _baseRosterVersion;
  num? get baseRosterVersion => _$this._baseRosterVersion;
  set baseRosterVersion(num? baseRosterVersion) =>
      _$this._baseRosterVersion = baseRosterVersion;

  String? _policyVersionId;
  String? get policyVersionId => _$this._policyVersionId;
  set policyVersionId(String? policyVersionId) =>
      _$this._policyVersionId = policyVersionId;

  ListBuilder<CommitMarkDto>? _marks;
  ListBuilder<CommitMarkDto> get marks =>
      _$this._marks ??= ListBuilder<CommitMarkDto>();
  set marks(ListBuilder<CommitMarkDto>? marks) => _$this._marks = marks;

  CommitConfiguredSessionDtoBuilder() {
    CommitConfiguredSessionDto._defaults(this);
  }

  CommitConfiguredSessionDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _intentId = $v.intentId;
      _baseRosterVersion = $v.baseRosterVersion;
      _policyVersionId = $v.policyVersionId;
      _marks = $v.marks.toBuilder();
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CommitConfiguredSessionDto other) {
    _$v = other as _$CommitConfiguredSessionDto;
  }

  @override
  void update(void Function(CommitConfiguredSessionDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CommitConfiguredSessionDto build() => _build();

  _$CommitConfiguredSessionDto _build() {
    _$CommitConfiguredSessionDto _$result;
    try {
      _$result = _$v ??
          _$CommitConfiguredSessionDto._(
            intentId: BuiltValueNullFieldError.checkNotNull(
                intentId, r'CommitConfiguredSessionDto', 'intentId'),
            baseRosterVersion: BuiltValueNullFieldError.checkNotNull(
                baseRosterVersion,
                r'CommitConfiguredSessionDto',
                'baseRosterVersion'),
            policyVersionId: BuiltValueNullFieldError.checkNotNull(
                policyVersionId,
                r'CommitConfiguredSessionDto',
                'policyVersionId'),
            marks: marks.build(),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'marks';
        marks.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'CommitConfiguredSessionDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
