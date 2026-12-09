//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_immunization_dto.g.dart';

/// CreateImmunizationDto
///
/// Properties:
/// * [studentId] - Student UUID
/// * [vaccineName] - Vaccine name
/// * [vaccineCode] - Vaccine code
/// * [doseNumber] - Dose number
/// * [administrationDate] - Administration date (YYYY-MM-DD)
/// * [nextDoseDate] - Next dose due (YYYY-MM-DD)
/// * [administeredBy] - Administered by (name)
/// * [clinicFacility] - Clinic / facility
/// * [batchNumber] - Vaccine batch number
/// * [sideEffects] - Reported side effects
@BuiltValue()
abstract class CreateImmunizationDto
    implements Built<CreateImmunizationDto, CreateImmunizationDtoBuilder> {
  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Vaccine name
  @BuiltValueField(wireName: r'vaccine_name')
  String get vaccineName;

  /// Vaccine code
  @BuiltValueField(wireName: r'vaccine_code')
  String? get vaccineCode;

  /// Dose number
  @BuiltValueField(wireName: r'dose_number')
  num? get doseNumber;

  /// Administration date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'administration_date')
  String get administrationDate;

  /// Next dose due (YYYY-MM-DD)
  @BuiltValueField(wireName: r'next_dose_date')
  String? get nextDoseDate;

  /// Administered by (name)
  @BuiltValueField(wireName: r'administered_by')
  String? get administeredBy;

  /// Clinic / facility
  @BuiltValueField(wireName: r'clinic_facility')
  String? get clinicFacility;

  /// Vaccine batch number
  @BuiltValueField(wireName: r'batch_number')
  String? get batchNumber;

  /// Reported side effects
  @BuiltValueField(wireName: r'side_effects')
  String? get sideEffects;

  CreateImmunizationDto._();

  factory CreateImmunizationDto([
    void updates(CreateImmunizationDtoBuilder b),
  ]) = _$CreateImmunizationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateImmunizationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateImmunizationDto> get serializer =>
      _$CreateImmunizationDtoSerializer();
}

class _$CreateImmunizationDtoSerializer
    implements PrimitiveSerializer<CreateImmunizationDto> {
  @override
  final Iterable<Type> types = const [
    CreateImmunizationDto,
    _$CreateImmunizationDto,
  ];

  @override
  final String wireName = r'CreateImmunizationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateImmunizationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'vaccine_name';
    yield serializers.serialize(
      object.vaccineName,
      specifiedType: const FullType(String),
    );
    if (object.vaccineCode != null) {
      yield r'vaccine_code';
      yield serializers.serialize(
        object.vaccineCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.doseNumber != null) {
      yield r'dose_number';
      yield serializers.serialize(
        object.doseNumber,
        specifiedType: const FullType(num),
      );
    }
    yield r'administration_date';
    yield serializers.serialize(
      object.administrationDate,
      specifiedType: const FullType(String),
    );
    if (object.nextDoseDate != null) {
      yield r'next_dose_date';
      yield serializers.serialize(
        object.nextDoseDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.administeredBy != null) {
      yield r'administered_by';
      yield serializers.serialize(
        object.administeredBy,
        specifiedType: const FullType(String),
      );
    }
    if (object.clinicFacility != null) {
      yield r'clinic_facility';
      yield serializers.serialize(
        object.clinicFacility,
        specifiedType: const FullType(String),
      );
    }
    if (object.batchNumber != null) {
      yield r'batch_number';
      yield serializers.serialize(
        object.batchNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.sideEffects != null) {
      yield r'side_effects';
      yield serializers.serialize(
        object.sideEffects,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateImmunizationDto object, {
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
    required CreateImmunizationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'vaccine_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vaccineName = valueDes;
          break;
        case r'vaccine_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vaccineCode = valueDes;
          break;
        case r'dose_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.doseNumber = valueDes;
          break;
        case r'administration_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.administrationDate = valueDes;
          break;
        case r'next_dose_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nextDoseDate = valueDes;
          break;
        case r'administered_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.administeredBy = valueDes;
          break;
        case r'clinic_facility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clinicFacility = valueDes;
          break;
        case r'batch_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.batchNumber = valueDes;
          break;
        case r'side_effects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sideEffects = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateImmunizationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateImmunizationDtoBuilder();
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
