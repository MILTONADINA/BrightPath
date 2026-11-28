//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_bind_dto.g.dart';

/// NativeBindDto
///
/// Properties:
/// * [protocolVersion]
/// * [generation] - Device session generation id (ADR-012 F12). Scopes the capture lease; not a credential and grants nothing. Absent: the lease is unavailable.
@BuiltValue()
abstract class NativeBindDto
    implements Built<NativeBindDto, NativeBindDtoBuilder> {
  @BuiltValueField(wireName: r'protocolVersion')
  NativeBindDtoProtocolVersionEnum? get protocolVersion;
  // enum protocolVersionEnum {  1,  };

  /// Device session generation id (ADR-012 F12). Scopes the capture lease; not a credential and grants nothing. Absent: the lease is unavailable.
  @BuiltValueField(wireName: r'generation')
  String? get generation;

  NativeBindDto._();

  factory NativeBindDto([void updates(NativeBindDtoBuilder b)]) =
      _$NativeBindDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeBindDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeBindDto> get serializer =>
      _$NativeBindDtoSerializer();
}

class _$NativeBindDtoSerializer implements PrimitiveSerializer<NativeBindDto> {
  @override
  final Iterable<Type> types = const [NativeBindDto, _$NativeBindDto];

  @override
  final String wireName = r'NativeBindDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeBindDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.protocolVersion != null) {
      yield r'protocolVersion';
      yield serializers.serialize(
        object.protocolVersion,
        specifiedType: const FullType(NativeBindDtoProtocolVersionEnum),
      );
    }
    if (object.generation != null) {
      yield r'generation';
      yield serializers.serialize(
        object.generation,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeBindDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required NativeBindDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'protocolVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(NativeBindDtoProtocolVersionEnum),
          ) as NativeBindDtoProtocolVersionEnum;
          result.protocolVersion = valueDes;
          break;
        case r'generation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.generation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeBindDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeBindDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class NativeBindDtoProtocolVersionEnum extends EnumClass {
  @BuiltValueEnumConst(wireNumber: 1)
  static const NativeBindDtoProtocolVersionEnum number1 =
      _$nativeBindDtoProtocolVersionEnum_number1;

  static Serializer<NativeBindDtoProtocolVersionEnum> get serializer =>
      _$nativeBindDtoProtocolVersionEnumSerializer;

  const NativeBindDtoProtocolVersionEnum._(String name) : super(name);

  static BuiltSet<NativeBindDtoProtocolVersionEnum> get values =>
      _$nativeBindDtoProtocolVersionEnumValues;
  static NativeBindDtoProtocolVersionEnum valueOf(String name) =>
      _$nativeBindDtoProtocolVersionEnumValueOf(name);
}
