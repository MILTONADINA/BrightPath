//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_licence_seat_dto.g.dart';

/// ReleaseLicenceSeatDto
///
/// Properties:
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class ReleaseLicenceSeatDto
    implements Built<ReleaseLicenceSeatDto, ReleaseLicenceSeatDtoBuilder> {
  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ReleaseLicenceSeatDto._();

  factory ReleaseLicenceSeatDto([
    void updates(ReleaseLicenceSeatDtoBuilder b),
  ]) = _$ReleaseLicenceSeatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseLicenceSeatDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseLicenceSeatDto> get serializer =>
      _$ReleaseLicenceSeatDtoSerializer();
}

class _$ReleaseLicenceSeatDtoSerializer
    implements PrimitiveSerializer<ReleaseLicenceSeatDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseLicenceSeatDto,
    _$ReleaseLicenceSeatDto,
  ];

  @override
  final String wireName = r'ReleaseLicenceSeatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseLicenceSeatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseLicenceSeatDto object, {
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
    required ReleaseLicenceSeatDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseLicenceSeatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseLicenceSeatDtoBuilder();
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
