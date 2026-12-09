//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_medication_administration_view.g.dart';

/// ClinicalMedicationAdministrationView
///
/// Properties:
/// * [id]
/// * [outcome]
/// * [replayed]
@BuiltValue()
abstract class ClinicalMedicationAdministrationView
    implements
        Built<
          ClinicalMedicationAdministrationView,
          ClinicalMedicationAdministrationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'outcome')
  ClinicalMedicationAdministrationViewOutcomeEnum get outcome;
  // enum outcomeEnum {  administered,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalMedicationAdministrationView._();

  factory ClinicalMedicationAdministrationView([
    void updates(ClinicalMedicationAdministrationViewBuilder b),
  ]) = _$ClinicalMedicationAdministrationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalMedicationAdministrationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalMedicationAdministrationView> get serializer =>
      _$ClinicalMedicationAdministrationViewSerializer();
}

class _$ClinicalMedicationAdministrationViewSerializer
    implements PrimitiveSerializer<ClinicalMedicationAdministrationView> {
  @override
  final Iterable<Type> types = const [
    ClinicalMedicationAdministrationView,
    _$ClinicalMedicationAdministrationView,
  ];

  @override
  final String wireName = r'ClinicalMedicationAdministrationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalMedicationAdministrationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        ClinicalMedicationAdministrationViewOutcomeEnum,
      ),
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
    ClinicalMedicationAdministrationView object, {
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
    required ClinicalMedicationAdministrationViewBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalMedicationAdministrationViewOutcomeEnum,
                    ),
                  )
                  as ClinicalMedicationAdministrationViewOutcomeEnum;
          result.outcome = valueDes;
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
  ClinicalMedicationAdministrationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalMedicationAdministrationViewBuilder();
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

class ClinicalMedicationAdministrationViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'administered')
  static const ClinicalMedicationAdministrationViewOutcomeEnum administered =
      _$clinicalMedicationAdministrationViewOutcomeEnum_administered;

  static Serializer<ClinicalMedicationAdministrationViewOutcomeEnum>
  get serializer => _$clinicalMedicationAdministrationViewOutcomeEnumSerializer;

  const ClinicalMedicationAdministrationViewOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalMedicationAdministrationViewOutcomeEnum> get values =>
      _$clinicalMedicationAdministrationViewOutcomeEnumValues;
  static ClinicalMedicationAdministrationViewOutcomeEnum valueOf(String name) =>
      _$clinicalMedicationAdministrationViewOutcomeEnumValueOf(name);
}
