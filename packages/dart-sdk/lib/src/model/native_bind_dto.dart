//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_bind_dto.g.dart';

/// NativeBindDto
///
/// Properties:
/// * [protocolVersion]
@BuiltValue()
abstract class NativeBindDto
    implements Built<NativeBindDto, NativeBindDtoBuilder> {
  @BuiltValueField(wireName: r'protocolVersion')
  NativeBindDtoProtocolVersionEnum? get protocolVersion;
  // enum protocolVersionEnum {  1,  };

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
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeBindDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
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
  @BuiltValueEnumConst(wireName: r'1')
  static const NativeBindDtoProtocolVersionEnum n1 =
      _$nativeBindDtoProtocolVersionEnum_n1;

  static Serializer<NativeBindDtoProtocolVersionEnum> get serializer =>
      _$nativeBindDtoProtocolVersionEnumSerializer;

  const NativeBindDtoProtocolVersionEnum._(String name) : super(name);

  static BuiltSet<NativeBindDtoProtocolVersionEnum> get values =>
      _$nativeBindDtoProtocolVersionEnumValues;
  static NativeBindDtoProtocolVersionEnum valueOf(String name) =>
      _$nativeBindDtoProtocolVersionEnumValueOf(name);
}
