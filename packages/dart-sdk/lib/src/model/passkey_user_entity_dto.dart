//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_user_entity_dto.g.dart';

/// PasskeyUserEntityDto
///
/// Properties:
/// * [id] - Opaque base64url WebAuthn user handle
/// * [name]
/// * [displayName]
@BuiltValue()
abstract class PasskeyUserEntityDto
    implements Built<PasskeyUserEntityDto, PasskeyUserEntityDtoBuilder> {
  /// Opaque base64url WebAuthn user handle
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'displayName')
  String get displayName;

  PasskeyUserEntityDto._();

  factory PasskeyUserEntityDto([void updates(PasskeyUserEntityDtoBuilder b)]) =
      _$PasskeyUserEntityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyUserEntityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyUserEntityDto> get serializer =>
      _$PasskeyUserEntityDtoSerializer();
}

class _$PasskeyUserEntityDtoSerializer
    implements PrimitiveSerializer<PasskeyUserEntityDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyUserEntityDto,
    _$PasskeyUserEntityDto,
  ];

  @override
  final String wireName = r'PasskeyUserEntityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyUserEntityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'displayName';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyUserEntityDto object, {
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
    required PasskeyUserEntityDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'displayName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyUserEntityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyUserEntityDtoBuilder();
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
