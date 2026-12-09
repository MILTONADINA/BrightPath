//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_exam_seat_plan_dto.g.dart';

/// PublishExamSeatPlanDto
///
/// Properties:
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class PublishExamSeatPlanDto
    implements Built<PublishExamSeatPlanDto, PublishExamSeatPlanDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishExamSeatPlanDto._();

  factory PublishExamSeatPlanDto([
    void updates(PublishExamSeatPlanDtoBuilder b),
  ]) = _$PublishExamSeatPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishExamSeatPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishExamSeatPlanDto> get serializer =>
      _$PublishExamSeatPlanDtoSerializer();
}

class _$PublishExamSeatPlanDtoSerializer
    implements PrimitiveSerializer<PublishExamSeatPlanDto> {
  @override
  final Iterable<Type> types = const [
    PublishExamSeatPlanDto,
    _$PublishExamSeatPlanDto,
  ];

  @override
  final String wireName = r'PublishExamSeatPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishExamSeatPlanDto object, {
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
    PublishExamSeatPlanDto object, {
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
    required PublishExamSeatPlanDtoBuilder result,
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
  PublishExamSeatPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishExamSeatPlanDtoBuilder();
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
