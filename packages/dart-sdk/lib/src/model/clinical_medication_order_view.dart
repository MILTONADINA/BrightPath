//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_medication_order_view.g.dart';

/// ClinicalMedicationOrderView
///
/// Properties:
/// * [id]
/// * [orderGroupId]
/// * [versionNo]
/// * [medicationRef]
/// * [doseInstructionRef]
/// * [safetyReviewRef]
/// * [replayed]
@BuiltValue()
abstract class ClinicalMedicationOrderView
    implements
        Built<ClinicalMedicationOrderView, ClinicalMedicationOrderViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'order_group_id')
  String get orderGroupId;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'medication_ref')
  String get medicationRef;

  @BuiltValueField(wireName: r'dose_instruction_ref')
  String get doseInstructionRef;

  @BuiltValueField(wireName: r'safety_review_ref')
  String get safetyReviewRef;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalMedicationOrderView._();

  factory ClinicalMedicationOrderView([
    void updates(ClinicalMedicationOrderViewBuilder b),
  ]) = _$ClinicalMedicationOrderView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalMedicationOrderViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalMedicationOrderView> get serializer =>
      _$ClinicalMedicationOrderViewSerializer();
}

class _$ClinicalMedicationOrderViewSerializer
    implements PrimitiveSerializer<ClinicalMedicationOrderView> {
  @override
  final Iterable<Type> types = const [
    ClinicalMedicationOrderView,
    _$ClinicalMedicationOrderView,
  ];

  @override
  final String wireName = r'ClinicalMedicationOrderView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalMedicationOrderView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'order_group_id';
    yield serializers.serialize(
      object.orderGroupId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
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
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalMedicationOrderView object, {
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
    required ClinicalMedicationOrderViewBuilder result,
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
        case r'order_group_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.orderGroupId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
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
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalMedicationOrderView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalMedicationOrderViewBuilder();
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
