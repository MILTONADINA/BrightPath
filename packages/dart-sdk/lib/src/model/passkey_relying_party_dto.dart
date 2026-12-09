//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_relying_party_dto.g.dart';

/// PasskeyRelyingPartyDto
///
/// Properties:
/// * [name]
/// * [id]
@BuiltValue()
abstract class PasskeyRelyingPartyDto
    implements Built<PasskeyRelyingPartyDto, PasskeyRelyingPartyDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'id')
  String get id;

  PasskeyRelyingPartyDto._();

  factory PasskeyRelyingPartyDto([
    void updates(PasskeyRelyingPartyDtoBuilder b),
  ]) = _$PasskeyRelyingPartyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyRelyingPartyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyRelyingPartyDto> get serializer =>
      _$PasskeyRelyingPartyDtoSerializer();
}

class _$PasskeyRelyingPartyDtoSerializer
    implements PrimitiveSerializer<PasskeyRelyingPartyDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyRelyingPartyDto,
    _$PasskeyRelyingPartyDto,
  ];

  @override
  final String wireName = r'PasskeyRelyingPartyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyRelyingPartyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyRelyingPartyDto object, {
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
    required PasskeyRelyingPartyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyRelyingPartyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyRelyingPartyDtoBuilder();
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
