//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_clinical_encounter_dto.g.dart';

/// CorrectClinicalEncounterDto
///
/// Properties:
/// * [complaint] - Presenting complaint / reason for the visit
/// * [status] - Visit disposition
/// * [diagnosis] - Clinical diagnosis
/// * [treatment] - Treatment administered
/// * [prescription] - Prescription issued
/// * [temperature] - Body temperature (°C)
/// * [bloodPressure] - Blood pressure
/// * [weight] - Weight (kg)
/// * [referredTo] - Facility/person the student was referred to
/// * [returnToClass] - Whether the student returned to class
/// * [notes] - Free-form notes
/// * [intentId] - Client intent id for replay
/// * [baseVersion] - Encounter version the correction was made against
/// * [reason] - Attributable reason for the correction
@BuiltValue()
abstract class CorrectClinicalEncounterDto
    implements
        Built<CorrectClinicalEncounterDto, CorrectClinicalEncounterDtoBuilder> {
  /// Presenting complaint / reason for the visit
  @BuiltValueField(wireName: r'complaint')
  String? get complaint;

  /// Visit disposition
  @BuiltValueField(wireName: r'status')
  CorrectClinicalEncounterDtoStatusEnum? get status;
  // enum statusEnum {  observation,  discharged,  admitted,  referred,  };

  /// Clinical diagnosis
  @BuiltValueField(wireName: r'diagnosis')
  String? get diagnosis;

  /// Treatment administered
  @BuiltValueField(wireName: r'treatment')
  String? get treatment;

  /// Prescription issued
  @BuiltValueField(wireName: r'prescription')
  String? get prescription;

  /// Body temperature (°C)
  @BuiltValueField(wireName: r'temperature')
  num? get temperature;

  /// Blood pressure
  @BuiltValueField(wireName: r'blood_pressure')
  String? get bloodPressure;

  /// Weight (kg)
  @BuiltValueField(wireName: r'weight')
  num? get weight;

  /// Facility/person the student was referred to
  @BuiltValueField(wireName: r'referred_to')
  String? get referredTo;

  /// Whether the student returned to class
  @BuiltValueField(wireName: r'return_to_class')
  bool? get returnToClass;

  /// Free-form notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Client intent id for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Encounter version the correction was made against
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Attributable reason for the correction
  @BuiltValueField(wireName: r'reason')
  String get reason;

  CorrectClinicalEncounterDto._();

  factory CorrectClinicalEncounterDto([
    void updates(CorrectClinicalEncounterDtoBuilder b),
  ]) = _$CorrectClinicalEncounterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectClinicalEncounterDtoBuilder b) =>
      b..status = CorrectClinicalEncounterDtoStatusEnum.valueOf('observation');

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectClinicalEncounterDto> get serializer =>
      _$CorrectClinicalEncounterDtoSerializer();
}

class _$CorrectClinicalEncounterDtoSerializer
    implements PrimitiveSerializer<CorrectClinicalEncounterDto> {
  @override
  final Iterable<Type> types = const [
    CorrectClinicalEncounterDto,
    _$CorrectClinicalEncounterDto,
  ];

  @override
  final String wireName = r'CorrectClinicalEncounterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectClinicalEncounterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.complaint != null) {
      yield r'complaint';
      yield serializers.serialize(
        object.complaint,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CorrectClinicalEncounterDtoStatusEnum),
      );
    }
    if (object.diagnosis != null) {
      yield r'diagnosis';
      yield serializers.serialize(
        object.diagnosis,
        specifiedType: const FullType(String),
      );
    }
    if (object.treatment != null) {
      yield r'treatment';
      yield serializers.serialize(
        object.treatment,
        specifiedType: const FullType(String),
      );
    }
    if (object.prescription != null) {
      yield r'prescription';
      yield serializers.serialize(
        object.prescription,
        specifiedType: const FullType(String),
      );
    }
    if (object.temperature != null) {
      yield r'temperature';
      yield serializers.serialize(
        object.temperature,
        specifiedType: const FullType(num),
      );
    }
    if (object.bloodPressure != null) {
      yield r'blood_pressure';
      yield serializers.serialize(
        object.bloodPressure,
        specifiedType: const FullType(String),
      );
    }
    if (object.weight != null) {
      yield r'weight';
      yield serializers.serialize(
        object.weight,
        specifiedType: const FullType(num),
      );
    }
    if (object.referredTo != null) {
      yield r'referred_to';
      yield serializers.serialize(
        object.referredTo,
        specifiedType: const FullType(String),
      );
    }
    if (object.returnToClass != null) {
      yield r'return_to_class';
      yield serializers.serialize(
        object.returnToClass,
        specifiedType: const FullType(bool),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectClinicalEncounterDto object, {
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
    required CorrectClinicalEncounterDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'complaint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.complaint = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CorrectClinicalEncounterDtoStatusEnum,
                    ),
                  )
                  as CorrectClinicalEncounterDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'diagnosis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.diagnosis = valueDes;
          break;
        case r'treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.treatment = valueDes;
          break;
        case r'prescription':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prescription = valueDes;
          break;
        case r'temperature':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.temperature = valueDes;
          break;
        case r'blood_pressure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bloodPressure = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weight = valueDes;
          break;
        case r'referred_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.referredTo = valueDes;
          break;
        case r'return_to_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.returnToClass = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectClinicalEncounterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectClinicalEncounterDtoBuilder();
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

class CorrectClinicalEncounterDtoStatusEnum extends EnumClass {
  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'observation')
  static const CorrectClinicalEncounterDtoStatusEnum observation =
      _$correctClinicalEncounterDtoStatusEnum_observation;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'discharged')
  static const CorrectClinicalEncounterDtoStatusEnum discharged =
      _$correctClinicalEncounterDtoStatusEnum_discharged;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'admitted')
  static const CorrectClinicalEncounterDtoStatusEnum admitted =
      _$correctClinicalEncounterDtoStatusEnum_admitted;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'referred')
  static const CorrectClinicalEncounterDtoStatusEnum referred =
      _$correctClinicalEncounterDtoStatusEnum_referred;

  static Serializer<CorrectClinicalEncounterDtoStatusEnum> get serializer =>
      _$correctClinicalEncounterDtoStatusEnumSerializer;

  const CorrectClinicalEncounterDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CorrectClinicalEncounterDtoStatusEnum> get values =>
      _$correctClinicalEncounterDtoStatusEnumValues;
  static CorrectClinicalEncounterDtoStatusEnum valueOf(String name) =>
      _$correctClinicalEncounterDtoStatusEnumValueOf(name);
}
