//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_algorithm_dto.g.dart';

/// PasskeyAlgorithmDto
///
/// Properties:
/// * [type]
/// * [alg]
@BuiltValue()
abstract class PasskeyAlgorithmDto
    implements Built<PasskeyAlgorithmDto, PasskeyAlgorithmDtoBuilder> {
  @BuiltValueField(wireName: r'type')
  PasskeyAlgorithmDtoTypeEnum get type;
  // enum typeEnum {  public-key,  };

  @BuiltValueField(wireName: r'alg')
  PasskeyAlgorithmDtoAlgEnum get alg;
  // enum algEnum {  -7,  -257,  };

  PasskeyAlgorithmDto._();

  factory PasskeyAlgorithmDto([void updates(PasskeyAlgorithmDtoBuilder b)]) =
      _$PasskeyAlgorithmDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyAlgorithmDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyAlgorithmDto> get serializer =>
      _$PasskeyAlgorithmDtoSerializer();
}

class _$PasskeyAlgorithmDtoSerializer
    implements PrimitiveSerializer<PasskeyAlgorithmDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyAlgorithmDto,
    _$PasskeyAlgorithmDto,
  ];

  @override
  final String wireName = r'PasskeyAlgorithmDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyAlgorithmDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(PasskeyAlgorithmDtoTypeEnum),
    );
    yield r'alg';
    yield serializers.serialize(
      object.alg,
      specifiedType: const FullType(PasskeyAlgorithmDtoAlgEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyAlgorithmDto object, {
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
    required PasskeyAlgorithmDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PasskeyAlgorithmDtoTypeEnum),
                  )
                  as PasskeyAlgorithmDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'alg':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PasskeyAlgorithmDtoAlgEnum),
                  )
                  as PasskeyAlgorithmDtoAlgEnum;
          result.alg = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyAlgorithmDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyAlgorithmDtoBuilder();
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

class PasskeyAlgorithmDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'public-key')
  static const PasskeyAlgorithmDtoTypeEnum publicKey =
      _$passkeyAlgorithmDtoTypeEnum_publicKey;

  static Serializer<PasskeyAlgorithmDtoTypeEnum> get serializer =>
      _$passkeyAlgorithmDtoTypeEnumSerializer;

  const PasskeyAlgorithmDtoTypeEnum._(String name) : super(name);

  static BuiltSet<PasskeyAlgorithmDtoTypeEnum> get values =>
      _$passkeyAlgorithmDtoTypeEnumValues;
  static PasskeyAlgorithmDtoTypeEnum valueOf(String name) =>
      _$passkeyAlgorithmDtoTypeEnumValueOf(name);
}

class PasskeyAlgorithmDtoAlgEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'-7')
  static const PasskeyAlgorithmDtoAlgEnum n7 = _$passkeyAlgorithmDtoAlgEnum_n7;
  @BuiltValueEnumConst(wireName: r'-257')
  static const PasskeyAlgorithmDtoAlgEnum n257 =
      _$passkeyAlgorithmDtoAlgEnum_n257;

  static Serializer<PasskeyAlgorithmDtoAlgEnum> get serializer =>
      _$passkeyAlgorithmDtoAlgEnumSerializer;

  const PasskeyAlgorithmDtoAlgEnum._(String name) : super(name);

  static BuiltSet<PasskeyAlgorithmDtoAlgEnum> get values =>
      _$passkeyAlgorithmDtoAlgEnumValues;
  static PasskeyAlgorithmDtoAlgEnum valueOf(String name) =>
      _$passkeyAlgorithmDtoAlgEnumValueOf(name);
}
