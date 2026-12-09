//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offer_intent_dto.g.dart';

/// OfferIntentDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same outcome.
@BuiltValue()
abstract class OfferIntentDto
    implements Built<OfferIntentDto, OfferIntentDtoBuilder> {
  /// Client intent id; a replay returns the same outcome.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  OfferIntentDto._();

  factory OfferIntentDto([void updates(OfferIntentDtoBuilder b)]) =
      _$OfferIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfferIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfferIntentDto> get serializer =>
      _$OfferIntentDtoSerializer();
}

class _$OfferIntentDtoSerializer
    implements PrimitiveSerializer<OfferIntentDto> {
  @override
  final Iterable<Type> types = const [OfferIntentDto, _$OfferIntentDto];

  @override
  final String wireName = r'OfferIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfferIntentDto object, {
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
    OfferIntentDto object, {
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
    required OfferIntentDtoBuilder result,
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
  OfferIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfferIntentDtoBuilder();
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
