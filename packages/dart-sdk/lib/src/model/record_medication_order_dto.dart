//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_medication_order_dto.g.dart';

/// RecordMedicationOrderDto
///
/// Properties:
/// * [learnerId] - Learner UUID
/// * [intentId] - Client intent id for replay
/// * [medicationRef] - Medication catalogue reference
/// * [doseInstructionRef] - Reference to the prescriber approved dosing statement
/// * [safetyReviewRef] - Reference to the reviewed safety input for this order
@BuiltValue()
abstract class RecordMedicationOrderDto
    implements
        Built<RecordMedicationOrderDto, RecordMedicationOrderDtoBuilder> {
  /// Learner UUID
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Client intent id for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Medication catalogue reference
  @BuiltValueField(wireName: r'medication_ref')
  String get medicationRef;

  /// Reference to the prescriber approved dosing statement
  @BuiltValueField(wireName: r'dose_instruction_ref')
  String get doseInstructionRef;

  /// Reference to the reviewed safety input for this order
  @BuiltValueField(wireName: r'safety_review_ref')
  String get safetyReviewRef;

  RecordMedicationOrderDto._();

  factory RecordMedicationOrderDto([
    void updates(RecordMedicationOrderDtoBuilder b),
  ]) = _$RecordMedicationOrderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordMedicationOrderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordMedicationOrderDto> get serializer =>
      _$RecordMedicationOrderDtoSerializer();
}

class _$RecordMedicationOrderDtoSerializer
    implements PrimitiveSerializer<RecordMedicationOrderDto> {
  @override
  final Iterable<Type> types = const [
    RecordMedicationOrderDto,
    _$RecordMedicationOrderDto,
  ];

  @override
  final String wireName = r'RecordMedicationOrderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordMedicationOrderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'medication_ref';
    yield serializers.serialize(
      object.medicationRef,
      specifiedType: const FullType(String),
    );
    yield r'dose_instruction_ref';
    yield serializers.serialize(
      object.doseInstructionRef,
      specifiedType: const FullType(String),
    );
    yield r'safety_review_ref';
    yield serializers.serialize(
      object.safetyReviewRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordMedicationOrderDto object, {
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
    required RecordMedicationOrderDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'medication_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.medicationRef = valueDes;
          break;
        case r'dose_instruction_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.doseInstructionRef = valueDes;
          break;
        case r'safety_review_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safetyReviewRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordMedicationOrderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordMedicationOrderDtoBuilder();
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
