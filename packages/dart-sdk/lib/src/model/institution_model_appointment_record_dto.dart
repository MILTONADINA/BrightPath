//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_appointment_record_dto.g.dart';

/// InstitutionModelAppointmentRecordDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [officeCode]
/// * [unitKind]
/// * [unitVersionId] - Exact current published faculty or department version.
/// * [staffId]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [supersedesAppointmentId] - The current appointment this one replaces. A stale or concurrently replaced base answers 409.
@BuiltValue()
abstract class InstitutionModelAppointmentRecordDto
    implements
        Built<
          InstitutionModelAppointmentRecordDto,
          InstitutionModelAppointmentRecordDtoBuilder
        > {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'office_code')
  InstitutionModelAppointmentRecordDtoOfficeCodeEnum get officeCode;
  // enum officeCodeEnum {  DEAN,  ASSOCIATE_DEAN,  DEPARTMENT_CHAIR,  DEPUTY_DEPARTMENT_CHAIR,  };

  @BuiltValueField(wireName: r'unit_kind')
  InstitutionModelAppointmentRecordDtoUnitKindEnum get unitKind;
  // enum unitKindEnum {  faculty,  department,  };

  /// Exact current published faculty or department version.
  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  /// The current appointment this one replaces. A stale or concurrently replaced base answers 409.
  @BuiltValueField(wireName: r'supersedes_appointment_id')
  String? get supersedesAppointmentId;

  InstitutionModelAppointmentRecordDto._();

  factory InstitutionModelAppointmentRecordDto([
    void updates(InstitutionModelAppointmentRecordDtoBuilder b),
  ]) = _$InstitutionModelAppointmentRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAppointmentRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAppointmentRecordDto> get serializer =>
      _$InstitutionModelAppointmentRecordDtoSerializer();
}

class _$InstitutionModelAppointmentRecordDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAppointmentRecordDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAppointmentRecordDto,
    _$InstitutionModelAppointmentRecordDto,
  ];

  @override
  final String wireName = r'InstitutionModelAppointmentRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAppointmentRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'office_code';
    yield serializers.serialize(
      object.officeCode,
      specifiedType: const FullType(
        InstitutionModelAppointmentRecordDtoOfficeCodeEnum,
      ),
    );
    yield r'unit_kind';
    yield serializers.serialize(
      object.unitKind,
      specifiedType: const FullType(
        InstitutionModelAppointmentRecordDtoUnitKindEnum,
      ),
    );
    yield r'unit_version_id';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.supersedesAppointmentId != null) {
      yield r'supersedes_appointment_id';
      yield serializers.serialize(
        object.supersedesAppointmentId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAppointmentRecordDto object, {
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
    required InstitutionModelAppointmentRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'office_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAppointmentRecordDtoOfficeCodeEnum,
                    ),
                  )
                  as InstitutionModelAppointmentRecordDtoOfficeCodeEnum;
          result.officeCode = valueDes;
          break;
        case r'unit_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAppointmentRecordDtoUnitKindEnum,
                    ),
                  )
                  as InstitutionModelAppointmentRecordDtoUnitKindEnum;
          result.unitKind = valueDes;
          break;
        case r'unit_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitVersionId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'supersedes_appointment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesAppointmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelAppointmentRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAppointmentRecordDtoBuilder();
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

class InstitutionModelAppointmentRecordDtoOfficeCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DEAN')
  static const InstitutionModelAppointmentRecordDtoOfficeCodeEnum DEAN =
      _$institutionModelAppointmentRecordDtoOfficeCodeEnum_DEAN;
  @BuiltValueEnumConst(wireName: r'ASSOCIATE_DEAN')
  static const InstitutionModelAppointmentRecordDtoOfficeCodeEnum
  ASSOCIATE_DEAN =
      _$institutionModelAppointmentRecordDtoOfficeCodeEnum_ASSOCIATE_DEAN;
  @BuiltValueEnumConst(wireName: r'DEPARTMENT_CHAIR')
  static const InstitutionModelAppointmentRecordDtoOfficeCodeEnum
  DEPARTMENT_CHAIR =
      _$institutionModelAppointmentRecordDtoOfficeCodeEnum_DEPARTMENT_CHAIR;
  @BuiltValueEnumConst(wireName: r'DEPUTY_DEPARTMENT_CHAIR')
  static const InstitutionModelAppointmentRecordDtoOfficeCodeEnum
  DEPUTY_DEPARTMENT_CHAIR =
      _$institutionModelAppointmentRecordDtoOfficeCodeEnum_DEPUTY_DEPARTMENT_CHAIR;

  static Serializer<InstitutionModelAppointmentRecordDtoOfficeCodeEnum>
  get serializer =>
      _$institutionModelAppointmentRecordDtoOfficeCodeEnumSerializer;

  const InstitutionModelAppointmentRecordDtoOfficeCodeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelAppointmentRecordDtoOfficeCodeEnum>
  get values => _$institutionModelAppointmentRecordDtoOfficeCodeEnumValues;
  static InstitutionModelAppointmentRecordDtoOfficeCodeEnum valueOf(
    String name,
  ) => _$institutionModelAppointmentRecordDtoOfficeCodeEnumValueOf(name);
}

class InstitutionModelAppointmentRecordDtoUnitKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'faculty')
  static const InstitutionModelAppointmentRecordDtoUnitKindEnum faculty =
      _$institutionModelAppointmentRecordDtoUnitKindEnum_faculty;
  @BuiltValueEnumConst(wireName: r'department')
  static const InstitutionModelAppointmentRecordDtoUnitKindEnum department =
      _$institutionModelAppointmentRecordDtoUnitKindEnum_department;

  static Serializer<InstitutionModelAppointmentRecordDtoUnitKindEnum>
  get serializer =>
      _$institutionModelAppointmentRecordDtoUnitKindEnumSerializer;

  const InstitutionModelAppointmentRecordDtoUnitKindEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelAppointmentRecordDtoUnitKindEnum>
  get values => _$institutionModelAppointmentRecordDtoUnitKindEnumValues;
  static InstitutionModelAppointmentRecordDtoUnitKindEnum valueOf(
    String name,
  ) => _$institutionModelAppointmentRecordDtoUnitKindEnumValueOf(name);
}
