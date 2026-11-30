// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'committed_mark_history_entry_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const CommittedMarkHistoryEntryDtoStatusEnum
    _$committedMarkHistoryEntryDtoStatusEnum_PRESENT =
    const CommittedMarkHistoryEntryDtoStatusEnum._('PRESENT');
const CommittedMarkHistoryEntryDtoStatusEnum
    _$committedMarkHistoryEntryDtoStatusEnum_ABSENT =
    const CommittedMarkHistoryEntryDtoStatusEnum._('ABSENT');
const CommittedMarkHistoryEntryDtoStatusEnum
    _$committedMarkHistoryEntryDtoStatusEnum_EXCUSED =
    const CommittedMarkHistoryEntryDtoStatusEnum._('EXCUSED');

CommittedMarkHistoryEntryDtoStatusEnum
    _$committedMarkHistoryEntryDtoStatusEnumValueOf(String name) {
  switch (name) {
    case 'PRESENT':
      return _$committedMarkHistoryEntryDtoStatusEnum_PRESENT;
    case 'ABSENT':
      return _$committedMarkHistoryEntryDtoStatusEnum_ABSENT;
    case 'EXCUSED':
      return _$committedMarkHistoryEntryDtoStatusEnum_EXCUSED;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommittedMarkHistoryEntryDtoStatusEnum>
    _$committedMarkHistoryEntryDtoStatusEnumValues = BuiltSet<
        CommittedMarkHistoryEntryDtoStatusEnum>(const <CommittedMarkHistoryEntryDtoStatusEnum>[
  _$committedMarkHistoryEntryDtoStatusEnum_PRESENT,
  _$committedMarkHistoryEntryDtoStatusEnum_ABSENT,
  _$committedMarkHistoryEntryDtoStatusEnum_EXCUSED,
]);

Serializer<CommittedMarkHistoryEntryDtoStatusEnum>
    _$committedMarkHistoryEntryDtoStatusEnumSerializer =
    _$CommittedMarkHistoryEntryDtoStatusEnumSerializer();

class _$CommittedMarkHistoryEntryDtoStatusEnumSerializer
    implements PrimitiveSerializer<CommittedMarkHistoryEntryDtoStatusEnum> {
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
    CommittedMarkHistoryEntryDtoStatusEnum
  ];
  @override
  final String wireName = 'CommittedMarkHistoryEntryDtoStatusEnum';

  @override
  Object serialize(Serializers serializers,
          CommittedMarkHistoryEntryDtoStatusEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommittedMarkHistoryEntryDtoStatusEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommittedMarkHistoryEntryDtoStatusEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommittedMarkHistoryEntryDto extends CommittedMarkHistoryEntryDto {
  @override
  final num versionNo;
  @override
  final CommittedMarkHistoryEntryDtoStatusEnum status;
  @override
  final DateTime recordedAt;

  factory _$CommittedMarkHistoryEntryDto(
          [void Function(CommittedMarkHistoryEntryDtoBuilder)? updates]) =>
      (CommittedMarkHistoryEntryDtoBuilder()..update(updates))._build();

  _$CommittedMarkHistoryEntryDto._(
      {required this.versionNo, required this.status, required this.recordedAt})
      : super._();
  @override
  CommittedMarkHistoryEntryDto rebuild(
          void Function(CommittedMarkHistoryEntryDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CommittedMarkHistoryEntryDtoBuilder toBuilder() =>
      CommittedMarkHistoryEntryDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CommittedMarkHistoryEntryDto &&
        versionNo == other.versionNo &&
        status == other.status &&
        recordedAt == other.recordedAt;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, versionNo.hashCode);
    _$hash = $jc(_$hash, status.hashCode);
    _$hash = $jc(_$hash, recordedAt.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommittedMarkHistoryEntryDto')
          ..add('versionNo', versionNo)
          ..add('status', status)
          ..add('recordedAt', recordedAt))
        .toString();
  }
}

class CommittedMarkHistoryEntryDtoBuilder
    implements
        Builder<CommittedMarkHistoryEntryDto,
            CommittedMarkHistoryEntryDtoBuilder> {
  _$CommittedMarkHistoryEntryDto? _$v;

  num? _versionNo;
  num? get versionNo => _$this._versionNo;
  set versionNo(num? versionNo) => _$this._versionNo = versionNo;

  CommittedMarkHistoryEntryDtoStatusEnum? _status;
  CommittedMarkHistoryEntryDtoStatusEnum? get status => _$this._status;
  set status(CommittedMarkHistoryEntryDtoStatusEnum? status) =>
      _$this._status = status;

  DateTime? _recordedAt;
  DateTime? get recordedAt => _$this._recordedAt;
  set recordedAt(DateTime? recordedAt) => _$this._recordedAt = recordedAt;

  CommittedMarkHistoryEntryDtoBuilder() {
    CommittedMarkHistoryEntryDto._defaults(this);
  }

  CommittedMarkHistoryEntryDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _versionNo = $v.versionNo;
      _status = $v.status;
      _recordedAt = $v.recordedAt;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CommittedMarkHistoryEntryDto other) {
    _$v = other as _$CommittedMarkHistoryEntryDto;
  }

  @override
  void update(void Function(CommittedMarkHistoryEntryDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CommittedMarkHistoryEntryDto build() => _build();

  _$CommittedMarkHistoryEntryDto _build() {
    final _$result = _$v ??
        _$CommittedMarkHistoryEntryDto._(
          versionNo: BuiltValueNullFieldError.checkNotNull(
              versionNo, r'CommittedMarkHistoryEntryDto', 'versionNo'),
          status: BuiltValueNullFieldError.checkNotNull(
              status, r'CommittedMarkHistoryEntryDto', 'status'),
          recordedAt: BuiltValueNullFieldError.checkNotNull(
              recordedAt, r'CommittedMarkHistoryEntryDto', 'recordedAt'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
