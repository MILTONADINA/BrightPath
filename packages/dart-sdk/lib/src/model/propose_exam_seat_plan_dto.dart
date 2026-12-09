//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'propose_exam_seat_plan_dto.g.dart';

/// ProposeExamSeatPlanDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [invigilatorsRequired] - Invigilators the proposal names from the slot pool (proposal only; confers no authority)
@BuiltValue()
abstract class ProposeExamSeatPlanDto
    implements Built<ProposeExamSeatPlanDto, ProposeExamSeatPlanDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Invigilators the proposal names from the slot pool (proposal only; confers no authority)
  @BuiltValueField(wireName: r'invigilators_required')
  num get invigilatorsRequired;

  ProposeExamSeatPlanDto._();

  factory ProposeExamSeatPlanDto([
    void updates(ProposeExamSeatPlanDtoBuilder b),
  ]) = _$ProposeExamSeatPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProposeExamSeatPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProposeExamSeatPlanDto> get serializer =>
      _$ProposeExamSeatPlanDtoSerializer();
}

class _$ProposeExamSeatPlanDtoSerializer
    implements PrimitiveSerializer<ProposeExamSeatPlanDto> {
  @override
  final Iterable<Type> types = const [
    ProposeExamSeatPlanDto,
    _$ProposeExamSeatPlanDto,
  ];

  @override
  final String wireName = r'ProposeExamSeatPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProposeExamSeatPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'invigilators_required';
    yield serializers.serialize(
      object.invigilatorsRequired,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProposeExamSeatPlanDto object, {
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
    required ProposeExamSeatPlanDtoBuilder result,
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
        case r'invigilators_required':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.invigilatorsRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProposeExamSeatPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProposeExamSeatPlanDtoBuilder();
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
