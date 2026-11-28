// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_revocation_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NativeRevocationDto extends NativeRevocationDto {
  @override
  final String sessionId;
  @override
  final String capability;

  factory _$NativeRevocationDto(
          [void Function(NativeRevocationDtoBuilder)? updates]) =>
      (NativeRevocationDtoBuilder()..update(updates))._build();

  _$NativeRevocationDto._({required this.sessionId, required this.capability})
      : super._();
  @override
  NativeRevocationDto rebuild(
          void Function(NativeRevocationDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeRevocationDtoBuilder toBuilder() =>
      NativeRevocationDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeRevocationDto &&
        sessionId == other.sessionId &&
        capability == other.capability;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, sessionId.hashCode);
    _$hash = $jc(_$hash, capability.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NativeRevocationDto')
          ..add('sessionId', sessionId)
          ..add('capability', capability))
        .toString();
  }
}

class NativeRevocationDtoBuilder
    implements Builder<NativeRevocationDto, NativeRevocationDtoBuilder> {
  _$NativeRevocationDto? _$v;

  String? _sessionId;
  String? get sessionId => _$this._sessionId;
  set sessionId(String? sessionId) => _$this._sessionId = sessionId;

  String? _capability;
  String? get capability => _$this._capability;
  set capability(String? capability) => _$this._capability = capability;

  NativeRevocationDtoBuilder() {
    NativeRevocationDto._defaults(this);
  }

  NativeRevocationDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _sessionId = $v.sessionId;
      _capability = $v.capability;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NativeRevocationDto other) {
    _$v = other as _$NativeRevocationDto;
  }

  @override
  void update(void Function(NativeRevocationDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeRevocationDto build() => _build();

  _$NativeRevocationDto _build() {
    final _$result = _$v ??
        _$NativeRevocationDto._(
          sessionId: BuiltValueNullFieldError.checkNotNull(
              sessionId, r'NativeRevocationDto', 'sessionId'),
          capability: BuiltValueNullFieldError.checkNotNull(
              capability, r'NativeRevocationDto', 'capability'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
