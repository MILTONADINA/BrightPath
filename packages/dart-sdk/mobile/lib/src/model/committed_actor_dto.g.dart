// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'committed_actor_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$CommittedActorDto extends CommittedActorDto {
  @override
  final String personId;
  @override
  final String? displayName;

  factory _$CommittedActorDto(
          [void Function(CommittedActorDtoBuilder)? updates]) =>
      (CommittedActorDtoBuilder()..update(updates))._build();

  _$CommittedActorDto._({required this.personId, this.displayName}) : super._();
  @override
  CommittedActorDto rebuild(void Function(CommittedActorDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CommittedActorDtoBuilder toBuilder() =>
      CommittedActorDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CommittedActorDto &&
        personId == other.personId &&
        displayName == other.displayName;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, personId.hashCode);
    _$hash = $jc(_$hash, displayName.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommittedActorDto')
          ..add('personId', personId)
          ..add('displayName', displayName))
        .toString();
  }
}

class CommittedActorDtoBuilder
    implements Builder<CommittedActorDto, CommittedActorDtoBuilder> {
  _$CommittedActorDto? _$v;

  String? _personId;
  String? get personId => _$this._personId;
  set personId(String? personId) => _$this._personId = personId;

  String? _displayName;
  String? get displayName => _$this._displayName;
  set displayName(String? displayName) => _$this._displayName = displayName;

  CommittedActorDtoBuilder() {
    CommittedActorDto._defaults(this);
  }

  CommittedActorDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _personId = $v.personId;
      _displayName = $v.displayName;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CommittedActorDto other) {
    _$v = other as _$CommittedActorDto;
  }

  @override
  void update(void Function(CommittedActorDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CommittedActorDto build() => _build();

  _$CommittedActorDto _build() {
    final _$result = _$v ??
        _$CommittedActorDto._(
          personId: BuiltValueNullFieldError.checkNotNull(
              personId, r'CommittedActorDto', 'personId'),
          displayName: displayName,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
