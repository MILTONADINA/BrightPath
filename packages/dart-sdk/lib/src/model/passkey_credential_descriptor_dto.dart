//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_credential_descriptor_dto.g.dart';

/// PasskeyCredentialDescriptorDto
///
/// Properties:
/// * [id]
/// * [type]
/// * [transports]
@BuiltValue()
abstract class PasskeyCredentialDescriptorDto
    implements
        Built<
          PasskeyCredentialDescriptorDto,
          PasskeyCredentialDescriptorDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'type')
  PasskeyCredentialDescriptorDtoTypeEnum get type;
  // enum typeEnum {  public-key,  };

  @BuiltValueField(wireName: r'transports')
  BuiltList<String>? get transports;

  PasskeyCredentialDescriptorDto._();

  factory PasskeyCredentialDescriptorDto([
    void updates(PasskeyCredentialDescriptorDtoBuilder b),
  ]) = _$PasskeyCredentialDescriptorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyCredentialDescriptorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyCredentialDescriptorDto> get serializer =>
      _$PasskeyCredentialDescriptorDtoSerializer();
}

class _$PasskeyCredentialDescriptorDtoSerializer
    implements PrimitiveSerializer<PasskeyCredentialDescriptorDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyCredentialDescriptorDto,
    _$PasskeyCredentialDescriptorDto,
  ];

  @override
  final String wireName = r'PasskeyCredentialDescriptorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyCredentialDescriptorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(PasskeyCredentialDescriptorDtoTypeEnum),
    );
    if (object.transports != null) {
      yield r'transports';
      yield serializers.serialize(
        object.transports,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyCredentialDescriptorDto object, {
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
    required PasskeyCredentialDescriptorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyCredentialDescriptorDtoTypeEnum,
                    ),
                  )
                  as PasskeyCredentialDescriptorDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'transports':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.transports.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyCredentialDescriptorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyCredentialDescriptorDtoBuilder();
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

class PasskeyCredentialDescriptorDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'public-key')
  static const PasskeyCredentialDescriptorDtoTypeEnum publicKey =
      _$passkeyCredentialDescriptorDtoTypeEnum_publicKey;

  static Serializer<PasskeyCredentialDescriptorDtoTypeEnum> get serializer =>
      _$passkeyCredentialDescriptorDtoTypeEnumSerializer;

  const PasskeyCredentialDescriptorDtoTypeEnum._(String name) : super(name);

  static BuiltSet<PasskeyCredentialDescriptorDtoTypeEnum> get values =>
      _$passkeyCredentialDescriptorDtoTypeEnumValues;
  static PasskeyCredentialDescriptorDtoTypeEnum valueOf(String name) =>
      _$passkeyCredentialDescriptorDtoTypeEnumValueOf(name);
}
