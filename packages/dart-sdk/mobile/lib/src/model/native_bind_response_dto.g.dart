// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_bind_response_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NativeBindResponseDto extends NativeBindResponseDto {
  @override
  final String sessionId;
  @override
  final String revocationCapability;
  @override
  final NativeCaptureLeaseDto captureLease;

  factory _$NativeBindResponseDto(
          [void Function(NativeBindResponseDtoBuilder)? updates]) =>
      (NativeBindResponseDtoBuilder()..update(updates))._build();

  _$NativeBindResponseDto._(
      {required this.sessionId,
      required this.revocationCapability,
      required this.captureLease})
      : super._();
  @override
  NativeBindResponseDto rebuild(
          void Function(NativeBindResponseDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeBindResponseDtoBuilder toBuilder() =>
      NativeBindResponseDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeBindResponseDto &&
        sessionId == other.sessionId &&
        revocationCapability == other.revocationCapability &&
        captureLease == other.captureLease;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, sessionId.hashCode);
    _$hash = $jc(_$hash, revocationCapability.hashCode);
    _$hash = $jc(_$hash, captureLease.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NativeBindResponseDto')
          ..add('sessionId', sessionId)
          ..add('revocationCapability', revocationCapability)
          ..add('captureLease', captureLease))
        .toString();
  }
}

class NativeBindResponseDtoBuilder
    implements Builder<NativeBindResponseDto, NativeBindResponseDtoBuilder> {
  _$NativeBindResponseDto? _$v;

  String? _sessionId;
  String? get sessionId => _$this._sessionId;
  set sessionId(String? sessionId) => _$this._sessionId = sessionId;

  String? _revocationCapability;
  String? get revocationCapability => _$this._revocationCapability;
  set revocationCapability(String? revocationCapability) =>
      _$this._revocationCapability = revocationCapability;

  NativeCaptureLeaseDtoBuilder? _captureLease;
  NativeCaptureLeaseDtoBuilder get captureLease =>
      _$this._captureLease ??= NativeCaptureLeaseDtoBuilder();
  set captureLease(NativeCaptureLeaseDtoBuilder? captureLease) =>
      _$this._captureLease = captureLease;

  NativeBindResponseDtoBuilder() {
    NativeBindResponseDto._defaults(this);
  }

  NativeBindResponseDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _sessionId = $v.sessionId;
      _revocationCapability = $v.revocationCapability;
      _captureLease = $v.captureLease.toBuilder();
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NativeBindResponseDto other) {
    _$v = other as _$NativeBindResponseDto;
  }

  @override
  void update(void Function(NativeBindResponseDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeBindResponseDto build() => _build();

  _$NativeBindResponseDto _build() {
    _$NativeBindResponseDto _$result;
    try {
      _$result = _$v ??
          _$NativeBindResponseDto._(
            sessionId: BuiltValueNullFieldError.checkNotNull(
                sessionId, r'NativeBindResponseDto', 'sessionId'),
            revocationCapability: BuiltValueNullFieldError.checkNotNull(
                revocationCapability,
                r'NativeBindResponseDto',
                'revocationCapability'),
            captureLease: captureLease.build(),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'captureLease';
        captureLease.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'NativeBindResponseDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
