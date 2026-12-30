// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_logout_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NativeLogoutDto extends NativeLogoutDto {
  @override
  final String sessionId;

  factory _$NativeLogoutDto([void Function(NativeLogoutDtoBuilder)? updates]) =>
      (NativeLogoutDtoBuilder()..update(updates))._build();

  _$NativeLogoutDto._({required this.sessionId}) : super._();
  @override
  NativeLogoutDto rebuild(void Function(NativeLogoutDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeLogoutDtoBuilder toBuilder() => NativeLogoutDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeLogoutDto && sessionId == other.sessionId;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, sessionId.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NativeLogoutDto')
          ..add('sessionId', sessionId))
        .toString();
  }
}

class NativeLogoutDtoBuilder
    implements Builder<NativeLogoutDto, NativeLogoutDtoBuilder> {
  _$NativeLogoutDto? _$v;

  String? _sessionId;
  String? get sessionId => _$this._sessionId;
  set sessionId(String? sessionId) => _$this._sessionId = sessionId;

  NativeLogoutDtoBuilder() {
    NativeLogoutDto._defaults(this);
  }

  NativeLogoutDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _sessionId = $v.sessionId;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NativeLogoutDto other) {
    _$v = other as _$NativeLogoutDto;
  }

  @override
  void update(void Function(NativeLogoutDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeLogoutDto build() => _build();

  _$NativeLogoutDto _build() {
    final _$result = _$v ??
        _$NativeLogoutDto._(
          sessionId: BuiltValueNullFieldError.checkNotNull(
              sessionId, r'NativeLogoutDto', 'sessionId'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
