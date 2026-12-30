// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'committed_mark_version_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const CommittedMarkVersionDtoCommittedStatusEnum
    _$committedMarkVersionDtoCommittedStatusEnum_PRESENT =
    const CommittedMarkVersionDtoCommittedStatusEnum._('PRESENT');
const CommittedMarkVersionDtoCommittedStatusEnum
    _$committedMarkVersionDtoCommittedStatusEnum_ABSENT =
    const CommittedMarkVersionDtoCommittedStatusEnum._('ABSENT');
const CommittedMarkVersionDtoCommittedStatusEnum
    _$committedMarkVersionDtoCommittedStatusEnum_EXCUSED =
    const CommittedMarkVersionDtoCommittedStatusEnum._('EXCUSED');

CommittedMarkVersionDtoCommittedStatusEnum
    _$committedMarkVersionDtoCommittedStatusEnumValueOf(String name) {
  switch (name) {
    case 'PRESENT':
      return _$committedMarkVersionDtoCommittedStatusEnum_PRESENT;
    case 'ABSENT':
      return _$committedMarkVersionDtoCommittedStatusEnum_ABSENT;
    case 'EXCUSED':
      return _$committedMarkVersionDtoCommittedStatusEnum_EXCUSED;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommittedMarkVersionDtoCommittedStatusEnum>
    _$committedMarkVersionDtoCommittedStatusEnumValues = BuiltSet<
        CommittedMarkVersionDtoCommittedStatusEnum>(const <CommittedMarkVersionDtoCommittedStatusEnum>[
  _$committedMarkVersionDtoCommittedStatusEnum_PRESENT,
  _$committedMarkVersionDtoCommittedStatusEnum_ABSENT,
  _$committedMarkVersionDtoCommittedStatusEnum_EXCUSED,
]);

const CommittedMarkVersionDtoCurrentStatusEnum
    _$committedMarkVersionDtoCurrentStatusEnum_PRESENT =
    const CommittedMarkVersionDtoCurrentStatusEnum._('PRESENT');
const CommittedMarkVersionDtoCurrentStatusEnum
    _$committedMarkVersionDtoCurrentStatusEnum_ABSENT =
    const CommittedMarkVersionDtoCurrentStatusEnum._('ABSENT');
const CommittedMarkVersionDtoCurrentStatusEnum
    _$committedMarkVersionDtoCurrentStatusEnum_EXCUSED =
    const CommittedMarkVersionDtoCurrentStatusEnum._('EXCUSED');

CommittedMarkVersionDtoCurrentStatusEnum
    _$committedMarkVersionDtoCurrentStatusEnumValueOf(String name) {
  switch (name) {
    case 'PRESENT':
      return _$committedMarkVersionDtoCurrentStatusEnum_PRESENT;
    case 'ABSENT':
      return _$committedMarkVersionDtoCurrentStatusEnum_ABSENT;
    case 'EXCUSED':
      return _$committedMarkVersionDtoCurrentStatusEnum_EXCUSED;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommittedMarkVersionDtoCurrentStatusEnum>
    _$committedMarkVersionDtoCurrentStatusEnumValues = BuiltSet<
        CommittedMarkVersionDtoCurrentStatusEnum>(const <CommittedMarkVersionDtoCurrentStatusEnum>[
  _$committedMarkVersionDtoCurrentStatusEnum_PRESENT,
  _$committedMarkVersionDtoCurrentStatusEnum_ABSENT,
  _$committedMarkVersionDtoCurrentStatusEnum_EXCUSED,
]);

Serializer<CommittedMarkVersionDtoCommittedStatusEnum>
    _$committedMarkVersionDtoCommittedStatusEnumSerializer =
    _$CommittedMarkVersionDtoCommittedStatusEnumSerializer();
Serializer<CommittedMarkVersionDtoCurrentStatusEnum>
    _$committedMarkVersionDtoCurrentStatusEnumSerializer =
    _$CommittedMarkVersionDtoCurrentStatusEnumSerializer();

class _$CommittedMarkVersionDtoCommittedStatusEnumSerializer
    implements PrimitiveSerializer<CommittedMarkVersionDtoCommittedStatusEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'PRESENT': 'PRESENT',
    'ABSENT': 'ABSENT',
    'EXCUSED': 'EXCUSED',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'PRESENT': 'PRESENT',
    'ABSENT': 'ABSENT',
    'EXCUSED': 'EXCUSED',
  };

  @override
  final Iterable<Type> types = const <Type>[
    CommittedMarkVersionDtoCommittedStatusEnum
  ];
  @override
  final String wireName = 'CommittedMarkVersionDtoCommittedStatusEnum';

  @override
  Object serialize(Serializers serializers,
          CommittedMarkVersionDtoCommittedStatusEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommittedMarkVersionDtoCommittedStatusEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommittedMarkVersionDtoCommittedStatusEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommittedMarkVersionDtoCurrentStatusEnumSerializer
    implements PrimitiveSerializer<CommittedMarkVersionDtoCurrentStatusEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'PRESENT': 'PRESENT',
    'ABSENT': 'ABSENT',
    'EXCUSED': 'EXCUSED',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'PRESENT': 'PRESENT',
    'ABSENT': 'ABSENT',
    'EXCUSED': 'EXCUSED',
  };

  @override
  final Iterable<Type> types = const <Type>[
    CommittedMarkVersionDtoCurrentStatusEnum
  ];
  @override
  final String wireName = 'CommittedMarkVersionDtoCurrentStatusEnum';

  @override
  Object serialize(Serializers serializers,
          CommittedMarkVersionDtoCurrentStatusEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommittedMarkVersionDtoCurrentStatusEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommittedMarkVersionDtoCurrentStatusEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommittedMarkVersionDto extends CommittedMarkVersionDto {
  @override
  final String learnerId;
  @override
  final CommittedMarkVersionDtoCommittedStatusEnum committedStatus;
  @override
  final CommittedMarkVersionDtoCurrentStatusEnum currentStatus;
  @override
  final num versionNo;
  @override
  final BuiltList<CommittedMarkHistoryEntryDto>? versions;

  factory _$CommittedMarkVersionDto(
          [void Function(CommittedMarkVersionDtoBuilder)? updates]) =>
      (CommittedMarkVersionDtoBuilder()..update(updates))._build();

  _$CommittedMarkVersionDto._(
      {required this.learnerId,
      required this.committedStatus,
      required this.currentStatus,
      required this.versionNo,
      this.versions})
      : super._();
  @override
  CommittedMarkVersionDto rebuild(
          void Function(CommittedMarkVersionDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CommittedMarkVersionDtoBuilder toBuilder() =>
      CommittedMarkVersionDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CommittedMarkVersionDto &&
        learnerId == other.learnerId &&
        committedStatus == other.committedStatus &&
        currentStatus == other.currentStatus &&
        versionNo == other.versionNo &&
        versions == other.versions;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, learnerId.hashCode);
    _$hash = $jc(_$hash, committedStatus.hashCode);
    _$hash = $jc(_$hash, currentStatus.hashCode);
    _$hash = $jc(_$hash, versionNo.hashCode);
    _$hash = $jc(_$hash, versions.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommittedMarkVersionDto')
          ..add('learnerId', learnerId)
          ..add('committedStatus', committedStatus)
          ..add('currentStatus', currentStatus)
          ..add('versionNo', versionNo)
          ..add('versions', versions))
        .toString();
  }
}

class CommittedMarkVersionDtoBuilder
    implements
        Builder<CommittedMarkVersionDto, CommittedMarkVersionDtoBuilder> {
  _$CommittedMarkVersionDto? _$v;

  String? _learnerId;
  String? get learnerId => _$this._learnerId;
  set learnerId(String? learnerId) => _$this._learnerId = learnerId;

  CommittedMarkVersionDtoCommittedStatusEnum? _committedStatus;
  CommittedMarkVersionDtoCommittedStatusEnum? get committedStatus =>
      _$this._committedStatus;
  set committedStatus(
          CommittedMarkVersionDtoCommittedStatusEnum? committedStatus) =>
      _$this._committedStatus = committedStatus;

  CommittedMarkVersionDtoCurrentStatusEnum? _currentStatus;
  CommittedMarkVersionDtoCurrentStatusEnum? get currentStatus =>
      _$this._currentStatus;
  set currentStatus(CommittedMarkVersionDtoCurrentStatusEnum? currentStatus) =>
      _$this._currentStatus = currentStatus;

  num? _versionNo;
  num? get versionNo => _$this._versionNo;
  set versionNo(num? versionNo) => _$this._versionNo = versionNo;

  ListBuilder<CommittedMarkHistoryEntryDto>? _versions;
  ListBuilder<CommittedMarkHistoryEntryDto> get versions =>
      _$this._versions ??= ListBuilder<CommittedMarkHistoryEntryDto>();
  set versions(ListBuilder<CommittedMarkHistoryEntryDto>? versions) =>
      _$this._versions = versions;

  CommittedMarkVersionDtoBuilder() {
    CommittedMarkVersionDto._defaults(this);
  }

  CommittedMarkVersionDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _learnerId = $v.learnerId;
      _committedStatus = $v.committedStatus;
      _currentStatus = $v.currentStatus;
      _versionNo = $v.versionNo;
      _versions = $v.versions?.toBuilder();
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CommittedMarkVersionDto other) {
    _$v = other as _$CommittedMarkVersionDto;
  }

  @override
  void update(void Function(CommittedMarkVersionDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CommittedMarkVersionDto build() => _build();

  _$CommittedMarkVersionDto _build() {
    _$CommittedMarkVersionDto _$result;
    try {
      _$result = _$v ??
          _$CommittedMarkVersionDto._(
            learnerId: BuiltValueNullFieldError.checkNotNull(
                learnerId, r'CommittedMarkVersionDto', 'learnerId'),
            committedStatus: BuiltValueNullFieldError.checkNotNull(
                committedStatus, r'CommittedMarkVersionDto', 'committedStatus'),
            currentStatus: BuiltValueNullFieldError.checkNotNull(
                currentStatus, r'CommittedMarkVersionDto', 'currentStatus'),
            versionNo: BuiltValueNullFieldError.checkNotNull(
                versionNo, r'CommittedMarkVersionDto', 'versionNo'),
            versions: _versions?.build(),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'versions';
        _versions?.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'CommittedMarkVersionDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
