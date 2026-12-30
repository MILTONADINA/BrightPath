// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_revocation_response_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const NativeRevocationResponseDtoStatusEnum
    _$nativeRevocationResponseDtoStatusEnum_REVOKED =
    const NativeRevocationResponseDtoStatusEnum._('REVOKED');

NativeRevocationResponseDtoStatusEnum
    _$nativeRevocationResponseDtoStatusEnumValueOf(String name) {
  switch (name) {
    case 'REVOKED':
      return _$nativeRevocationResponseDtoStatusEnum_REVOKED;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<NativeRevocationResponseDtoStatusEnum>
    _$nativeRevocationResponseDtoStatusEnumValues = BuiltSet<
        NativeRevocationResponseDtoStatusEnum>(const <NativeRevocationResponseDtoStatusEnum>[
  _$nativeRevocationResponseDtoStatusEnum_REVOKED,
]);

const NativeRevocationResponseDtoProviderRevocationEnum
    _$nativeRevocationResponseDtoProviderRevocationEnum_PENDING =
    const NativeRevocationResponseDtoProviderRevocationEnum._('PENDING');
const NativeRevocationResponseDtoProviderRevocationEnum
    _$nativeRevocationResponseDtoProviderRevocationEnum_REVOKED =
    const NativeRevocationResponseDtoProviderRevocationEnum._('REVOKED');

NativeRevocationResponseDtoProviderRevocationEnum
    _$nativeRevocationResponseDtoProviderRevocationEnumValueOf(String name) {
  switch (name) {
    case 'PENDING':
      return _$nativeRevocationResponseDtoProviderRevocationEnum_PENDING;
    case 'REVOKED':
      return _$nativeRevocationResponseDtoProviderRevocationEnum_REVOKED;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<NativeRevocationResponseDtoProviderRevocationEnum>
    _$nativeRevocationResponseDtoProviderRevocationEnumValues = BuiltSet<
        NativeRevocationResponseDtoProviderRevocationEnum>(const <NativeRevocationResponseDtoProviderRevocationEnum>[
  _$nativeRevocationResponseDtoProviderRevocationEnum_PENDING,
  _$nativeRevocationResponseDtoProviderRevocationEnum_REVOKED,
]);

Serializer<NativeRevocationResponseDtoStatusEnum>
    _$nativeRevocationResponseDtoStatusEnumSerializer =
    _$NativeRevocationResponseDtoStatusEnumSerializer();
Serializer<NativeRevocationResponseDtoProviderRevocationEnum>
    _$nativeRevocationResponseDtoProviderRevocationEnumSerializer =
    _$NativeRevocationResponseDtoProviderRevocationEnumSerializer();

class _$NativeRevocationResponseDtoStatusEnumSerializer
    implements PrimitiveSerializer<NativeRevocationResponseDtoStatusEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'REVOKED': 'REVOKED',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'REVOKED': 'REVOKED',
  };

  @override
  final Iterable<Type> types = const <Type>[
    NativeRevocationResponseDtoStatusEnum
  ];
  @override
  final String wireName = 'NativeRevocationResponseDtoStatusEnum';

  @override
  Object serialize(
          Serializers serializers, NativeRevocationResponseDtoStatusEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  NativeRevocationResponseDtoStatusEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      NativeRevocationResponseDtoStatusEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$NativeRevocationResponseDtoProviderRevocationEnumSerializer
    implements
        PrimitiveSerializer<NativeRevocationResponseDtoProviderRevocationEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'PENDING': 'PENDING',
    'REVOKED': 'REVOKED',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'PENDING': 'PENDING',
    'REVOKED': 'REVOKED',
  };

  @override
  final Iterable<Type> types = const <Type>[
    NativeRevocationResponseDtoProviderRevocationEnum
  ];
  @override
  final String wireName = 'NativeRevocationResponseDtoProviderRevocationEnum';

  @override
  Object serialize(Serializers serializers,
          NativeRevocationResponseDtoProviderRevocationEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  NativeRevocationResponseDtoProviderRevocationEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      NativeRevocationResponseDtoProviderRevocationEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$NativeRevocationResponseDto extends NativeRevocationResponseDto {
  @override
  final NativeRevocationResponseDtoStatusEnum status;
  @override
  final NativeRevocationResponseDtoProviderRevocationEnum providerRevocation;

  factory _$NativeRevocationResponseDto(
          [void Function(NativeRevocationResponseDtoBuilder)? updates]) =>
      (NativeRevocationResponseDtoBuilder()..update(updates))._build();

  _$NativeRevocationResponseDto._(
      {required this.status, required this.providerRevocation})
      : super._();
  @override
  NativeRevocationResponseDto rebuild(
          void Function(NativeRevocationResponseDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeRevocationResponseDtoBuilder toBuilder() =>
      NativeRevocationResponseDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeRevocationResponseDto &&
        status == other.status &&
        providerRevocation == other.providerRevocation;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, status.hashCode);
    _$hash = $jc(_$hash, providerRevocation.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NativeRevocationResponseDto')
          ..add('status', status)
          ..add('providerRevocation', providerRevocation))
        .toString();
  }
}

class NativeRevocationResponseDtoBuilder
    implements
        Builder<NativeRevocationResponseDto,
            NativeRevocationResponseDtoBuilder> {
  _$NativeRevocationResponseDto? _$v;

  NativeRevocationResponseDtoStatusEnum? _status;
  NativeRevocationResponseDtoStatusEnum? get status => _$this._status;
  set status(NativeRevocationResponseDtoStatusEnum? status) =>
      _$this._status = status;

  NativeRevocationResponseDtoProviderRevocationEnum? _providerRevocation;
  NativeRevocationResponseDtoProviderRevocationEnum? get providerRevocation =>
      _$this._providerRevocation;
  set providerRevocation(
          NativeRevocationResponseDtoProviderRevocationEnum?
              providerRevocation) =>
      _$this._providerRevocation = providerRevocation;

  NativeRevocationResponseDtoBuilder() {
    NativeRevocationResponseDto._defaults(this);
  }

  NativeRevocationResponseDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _status = $v.status;
      _providerRevocation = $v.providerRevocation;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NativeRevocationResponseDto other) {
    _$v = other as _$NativeRevocationResponseDto;
  }

  @override
  void update(void Function(NativeRevocationResponseDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeRevocationResponseDto build() => _build();

  _$NativeRevocationResponseDto _build() {
    final _$result = _$v ??
        _$NativeRevocationResponseDto._(
          status: BuiltValueNullFieldError.checkNotNull(
              status, r'NativeRevocationResponseDto', 'status'),
          providerRevocation: BuiltValueNullFieldError.checkNotNull(
              providerRevocation,
              r'NativeRevocationResponseDto',
              'providerRevocation'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
