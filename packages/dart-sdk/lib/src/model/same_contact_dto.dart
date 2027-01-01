//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'same_contact_dto.g.dart';

/// SameContactDto
///
/// Properties:
/// * [partyId]
/// * [guardian]
@BuiltValue()
abstract class SameContactDto
    implements Built<SameContactDto, SameContactDtoBuilder> {
  @BuiltValueField(wireName: r'party_id')
  String get partyId;

  @BuiltValueField(wireName: r'guardian')
  String get guardian;

  SameContactDto._();

  factory SameContactDto([void updates(SameContactDtoBuilder b)]) =
      _$SameContactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SameContactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SameContactDto> get serializer =>
      _$SameContactDtoSerializer();
}

class _$SameContactDtoSerializer
    implements PrimitiveSerializer<SameContactDto> {
  @override
  final Iterable<Type> types = const [SameContactDto, _$SameContactDto];

  @override
  final String wireName = r'SameContactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SameContactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'party_id';
    yield serializers.serialize(
      object.partyId,
      specifiedType: const FullType(String),
    );
    yield r'guardian';
    yield serializers.serialize(
      object.guardian,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SameContactDto object, {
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
    required SameContactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'party_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.partyId = valueDes;
          break;
        case r'guardian':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.guardian = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SameContactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SameContactDtoBuilder();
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
