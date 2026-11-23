// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'commit_mark_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const CommitMarkDtoStatusEnum _$commitMarkDtoStatusEnum_PRESENT =
    const CommitMarkDtoStatusEnum._('PRESENT');
const CommitMarkDtoStatusEnum _$commitMarkDtoStatusEnum_ABSENT =
    const CommitMarkDtoStatusEnum._('ABSENT');
const CommitMarkDtoStatusEnum _$commitMarkDtoStatusEnum_EXCUSED =
    const CommitMarkDtoStatusEnum._('EXCUSED');

CommitMarkDtoStatusEnum _$commitMarkDtoStatusEnumValueOf(String name) {
  switch (name) {
    case 'PRESENT':
      return _$commitMarkDtoStatusEnum_PRESENT;
    case 'ABSENT':
      return _$commitMarkDtoStatusEnum_ABSENT;
    case 'EXCUSED':
      return _$commitMarkDtoStatusEnum_EXCUSED;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommitMarkDtoStatusEnum> _$commitMarkDtoStatusEnumValues =
    BuiltSet<CommitMarkDtoStatusEnum>(const <CommitMarkDtoStatusEnum>[
  _$commitMarkDtoStatusEnum_PRESENT,
  _$commitMarkDtoStatusEnum_ABSENT,
  _$commitMarkDtoStatusEnum_EXCUSED,
]);

Serializer<CommitMarkDtoStatusEnum> _$commitMarkDtoStatusEnumSerializer =
    _$CommitMarkDtoStatusEnumSerializer();

class _$CommitMarkDtoStatusEnumSerializer
    implements PrimitiveSerializer<CommitMarkDtoStatusEnum> {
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
  final Iterable<Type> types = const <Type>[CommitMarkDtoStatusEnum];
  @override
  final String wireName = 'CommitMarkDtoStatusEnum';

  @override
  Object serialize(Serializers serializers, CommitMarkDtoStatusEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommitMarkDtoStatusEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommitMarkDtoStatusEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommitMarkDto extends CommitMarkDto {
  @override
  final String learnerId;
  @override
  final CommitMarkDtoStatusEnum status;

  factory _$CommitMarkDto([void Function(CommitMarkDtoBuilder)? updates]) =>
      (CommitMarkDtoBuilder()..update(updates))._build();

  _$CommitMarkDto._({required this.learnerId, required this.status})
      : super._();
  @override
  CommitMarkDto rebuild(void Function(CommitMarkDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CommitMarkDtoBuilder toBuilder() => CommitMarkDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CommitMarkDto &&
        learnerId == other.learnerId &&
        status == other.status;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, learnerId.hashCode);
    _$hash = $jc(_$hash, status.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommitMarkDto')
          ..add('learnerId', learnerId)
          ..add('status', status))
        .toString();
  }
}

class CommitMarkDtoBuilder
    implements Builder<CommitMarkDto, CommitMarkDtoBuilder> {
  _$CommitMarkDto? _$v;

  String? _learnerId;
  String? get learnerId => _$this._learnerId;
  set learnerId(String? learnerId) => _$this._learnerId = learnerId;

  CommitMarkDtoStatusEnum? _status;
  CommitMarkDtoStatusEnum? get status => _$this._status;
  set status(CommitMarkDtoStatusEnum? status) => _$this._status = status;

  CommitMarkDtoBuilder() {
    CommitMarkDto._defaults(this);
  }

  CommitMarkDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _learnerId = $v.learnerId;
      _status = $v.status;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CommitMarkDto other) {
    _$v = other as _$CommitMarkDto;
  }

  @override
  void update(void Function(CommitMarkDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CommitMarkDto build() => _build();

  _$CommitMarkDto _build() {
    final _$result = _$v ??
        _$CommitMarkDto._(
          learnerId: BuiltValueNullFieldError.checkNotNull(
              learnerId, r'CommitMarkDto', 'learnerId'),
          status: BuiltValueNullFieldError.checkNotNull(
              status, r'CommitMarkDto', 'status'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
