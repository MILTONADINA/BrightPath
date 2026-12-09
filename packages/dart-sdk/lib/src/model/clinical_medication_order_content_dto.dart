//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_medication_order_content_dto.g.dart';

/// ClinicalMedicationOrderContentDto
///
/// Properties:
/// * [medicationRef]
/// * [doseInstructionRef]
/// * [safetyReviewRef]
@BuiltValue()
abstract class ClinicalMedicationOrderContentDto
    implements
        Built<
          ClinicalMedicationOrderContentDto,
          ClinicalMedicationOrderContentDtoBuilder
        > {
  @BuiltValueField(wireName: r'medication_ref')
  String get medicationRef;

  @BuiltValueField(wireName: r'dose_instruction_ref')
  String get doseInstructionRef;

  @BuiltValueField(wireName: r'safety_review_ref')
  String get safetyReviewRef;

  ClinicalMedicationOrderContentDto._();

  factory ClinicalMedicationOrderContentDto([
    void updates(ClinicalMedicationOrderContentDtoBuilder b),
  ]) = _$ClinicalMedicationOrderContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalMedicationOrderContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalMedicationOrderContentDto> get serializer =>
      _$ClinicalMedicationOrderContentDtoSerializer();
}

class _$ClinicalMedicationOrderContentDtoSerializer
    implements PrimitiveSerializer<ClinicalMedicationOrderContentDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalMedicationOrderContentDto,
    _$ClinicalMedicationOrderContentDto,
  ];

  @override
  final String wireName = r'ClinicalMedicationOrderContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalMedicationOrderContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    ClinicalMedicationOrderContentDto object, {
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
    required ClinicalMedicationOrderContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  ClinicalMedicationOrderContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalMedicationOrderContentDtoBuilder();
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
