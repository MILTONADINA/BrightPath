// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_bind_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const NativeBindDtoProtocolVersionEnum
    _$nativeBindDtoProtocolVersionEnum_number1 =
    const NativeBindDtoProtocolVersionEnum._('number1');

NativeBindDtoProtocolVersionEnum _$nativeBindDtoProtocolVersionEnumValueOf(
    String name) {
  switch (name) {
    case 'number1':
      return _$nativeBindDtoProtocolVersionEnum_number1;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<NativeBindDtoProtocolVersionEnum>
    _$nativeBindDtoProtocolVersionEnumValues = BuiltSet<
        NativeBindDtoProtocolVersionEnum>(const <NativeBindDtoProtocolVersionEnum>[
  _$nativeBindDtoProtocolVersionEnum_number1,
]);

Serializer<NativeBindDtoProtocolVersionEnum>
    _$nativeBindDtoProtocolVersionEnumSerializer =
    _$NativeBindDtoProtocolVersionEnumSerializer();

class _$NativeBindDtoProtocolVersionEnumSerializer
    implements PrimitiveSerializer<NativeBindDtoProtocolVersionEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'number1': 1,
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    1: 'number1',
  };

  @override
  final Iterable<Type> types = const <Type>[NativeBindDtoProtocolVersionEnum];
  @override
  final String wireName = 'NativeBindDtoProtocolVersionEnum';

  @override
  Object serialize(
          Serializers serializers, NativeBindDtoProtocolVersionEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  NativeBindDtoProtocolVersionEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      NativeBindDtoProtocolVersionEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$NativeBindDto extends NativeBindDto {
  @override
  final NativeBindDtoProtocolVersionEnum? protocolVersion;
  @override
  final String? generation;

  factory _$NativeBindDto([void Function(NativeBindDtoBuilder)? updates]) =>
      (NativeBindDtoBuilder()..update(updates))._build();

  _$NativeBindDto._({this.protocolVersion, this.generation}) : super._();
  @override
  NativeBindDto rebuild(void Function(NativeBindDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeBindDtoBuilder toBuilder() => NativeBindDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeBindDto &&
        protocolVersion == other.protocolVersion &&
        generation == other.generation;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, protocolVersion.hashCode);
    _$hash = $jc(_$hash, generation.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NativeBindDto')
          ..add('protocolVersion', protocolVersion)
          ..add('generation', generation))
        .toString();
  }
}

class NativeBindDtoBuilder
    implements Builder<NativeBindDto, NativeBindDtoBuilder> {
  _$NativeBindDto? _$v;

  NativeBindDtoProtocolVersionEnum? _protocolVersion;
  NativeBindDtoProtocolVersionEnum? get protocolVersion =>
      _$this._protocolVersion;
  set protocolVersion(NativeBindDtoProtocolVersionEnum? protocolVersion) =>
      _$this._protocolVersion = protocolVersion;

  String? _generation;
  String? get generation => _$this._generation;
  set generation(String? generation) => _$this._generation = generation;

  NativeBindDtoBuilder() {
    NativeBindDto._defaults(this);
  }

  NativeBindDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _protocolVersion = $v.protocolVersion;
      _generation = $v.generation;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NativeBindDto other) {
    _$v = other as _$NativeBindDto;
  }

  @override
  void update(void Function(NativeBindDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeBindDto build() => _build();

  _$NativeBindDto _build() {
    final _$result = _$v ??
        _$NativeBindDto._(
          protocolVersion: protocolVersion,
          generation: generation,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
