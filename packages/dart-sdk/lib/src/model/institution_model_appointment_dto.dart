//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_appointment_dto.g.dart';

/// InstitutionModelAppointmentDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [stableId] - Office-seat chain identity.
/// * [versionNo]
/// * [supersedesId]
/// * [officeCode]
/// * [unitKind]
/// * [unitStableId]
/// * [unitVersionId]
/// * [staffId]
/// * [policyRef]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [endedAt]
/// * [endReason]
/// * [createdAt]
/// * [authorityEffect] - An appointment creates or changes no grant. Access needs the separate grant operations.
@BuiltValue()
abstract class InstitutionModelAppointmentDto
    implements
        Built<
          InstitutionModelAppointmentDto,
          InstitutionModelAppointmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Office-seat chain identity.
  @BuiltValueField(wireName: r'stable_id')
  String get stableId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'office_code')
  InstitutionModelAppointmentDtoOfficeCodeEnum get officeCode;
  // enum officeCodeEnum {  DEAN,  ASSOCIATE_DEAN,  DEPARTMENT_CHAIR,  DEPUTY_DEPARTMENT_CHAIR,  };

  @BuiltValueField(wireName: r'unit_kind')
  InstitutionModelAppointmentDtoUnitKindEnum get unitKind;
  // enum unitKindEnum {  faculty,  department,  };

  @BuiltValueField(wireName: r'unit_stable_id')
  String get unitStableId;

  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'policy_ref')
  String get policyRef;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'ended_at')
  DateTime? get endedAt;

  @BuiltValueField(wireName: r'end_reason')
  String? get endReason;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// An appointment creates or changes no grant. Access needs the separate grant operations.
  @BuiltValueField(wireName: r'authority_effect')
  InstitutionModelAppointmentDtoAuthorityEffectEnum get authorityEffect;
  // enum authorityEffectEnum {  none,  };

  InstitutionModelAppointmentDto._();

  factory InstitutionModelAppointmentDto([
    void updates(InstitutionModelAppointmentDtoBuilder b),
  ]) = _$InstitutionModelAppointmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAppointmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAppointmentDto> get serializer =>
      _$InstitutionModelAppointmentDtoSerializer();
}

class _$InstitutionModelAppointmentDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAppointmentDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAppointmentDto,
    _$InstitutionModelAppointmentDto,
  ];

  @override
  final String wireName = r'InstitutionModelAppointmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAppointmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'stable_id';
    yield serializers.serialize(
      object.stableId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'office_code';
    yield serializers.serialize(
      object.officeCode,
      specifiedType: const FullType(
        InstitutionModelAppointmentDtoOfficeCodeEnum,
      ),
    );
    yield r'unit_kind';
    yield serializers.serialize(
      object.unitKind,
      specifiedType: const FullType(InstitutionModelAppointmentDtoUnitKindEnum),
    );
    yield r'unit_stable_id';
    yield serializers.serialize(
      object.unitStableId,
      specifiedType: const FullType(String),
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
    yield r'policy_ref';
    yield serializers.serialize(
      object.policyRef,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'ended_at';
    yield object.endedAt == null
        ? null
        : serializers.serialize(
            object.endedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'end_reason';
    yield object.endReason == null
        ? null
        : serializers.serialize(
            object.endReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'authority_effect';
    yield serializers.serialize(
      object.authorityEffect,
      specifiedType: const FullType(
        InstitutionModelAppointmentDtoAuthorityEffectEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAppointmentDto object, {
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
    required InstitutionModelAppointmentDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'stable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stableId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'office_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAppointmentDtoOfficeCodeEnum,
                    ),
                  )
                  as InstitutionModelAppointmentDtoOfficeCodeEnum;
          result.officeCode = valueDes;
          break;
        case r'unit_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAppointmentDtoUnitKindEnum,
                    ),
                  )
                  as InstitutionModelAppointmentDtoUnitKindEnum;
          result.unitKind = valueDes;
          break;
        case r'unit_stable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitStableId = valueDes;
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
        case r'policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyRef = valueDes;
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
        case r'ended_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endedAt = valueDes;
          break;
        case r'end_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.endReason = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'authority_effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAppointmentDtoAuthorityEffectEnum,
                    ),
                  )
                  as InstitutionModelAppointmentDtoAuthorityEffectEnum;
          result.authorityEffect = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelAppointmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAppointmentDtoBuilder();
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

class InstitutionModelAppointmentDtoOfficeCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DEAN')
  static const InstitutionModelAppointmentDtoOfficeCodeEnum DEAN =
      _$institutionModelAppointmentDtoOfficeCodeEnum_DEAN;
  @BuiltValueEnumConst(wireName: r'ASSOCIATE_DEAN')
  static const InstitutionModelAppointmentDtoOfficeCodeEnum ASSOCIATE_DEAN =
      _$institutionModelAppointmentDtoOfficeCodeEnum_ASSOCIATE_DEAN;
  @BuiltValueEnumConst(wireName: r'DEPARTMENT_CHAIR')
  static const InstitutionModelAppointmentDtoOfficeCodeEnum DEPARTMENT_CHAIR =
      _$institutionModelAppointmentDtoOfficeCodeEnum_DEPARTMENT_CHAIR;
  @BuiltValueEnumConst(wireName: r'DEPUTY_DEPARTMENT_CHAIR')
  static const InstitutionModelAppointmentDtoOfficeCodeEnum
  DEPUTY_DEPARTMENT_CHAIR =
      _$institutionModelAppointmentDtoOfficeCodeEnum_DEPUTY_DEPARTMENT_CHAIR;

  static Serializer<InstitutionModelAppointmentDtoOfficeCodeEnum>
  get serializer => _$institutionModelAppointmentDtoOfficeCodeEnumSerializer;

  const InstitutionModelAppointmentDtoOfficeCodeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelAppointmentDtoOfficeCodeEnum> get values =>
      _$institutionModelAppointmentDtoOfficeCodeEnumValues;
  static InstitutionModelAppointmentDtoOfficeCodeEnum valueOf(String name) =>
      _$institutionModelAppointmentDtoOfficeCodeEnumValueOf(name);
}

class InstitutionModelAppointmentDtoUnitKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'faculty')
  static const InstitutionModelAppointmentDtoUnitKindEnum faculty =
      _$institutionModelAppointmentDtoUnitKindEnum_faculty;
  @BuiltValueEnumConst(wireName: r'department')
  static const InstitutionModelAppointmentDtoUnitKindEnum department =
      _$institutionModelAppointmentDtoUnitKindEnum_department;

  static Serializer<InstitutionModelAppointmentDtoUnitKindEnum>
  get serializer => _$institutionModelAppointmentDtoUnitKindEnumSerializer;

  const InstitutionModelAppointmentDtoUnitKindEnum._(String name) : super(name);

  static BuiltSet<InstitutionModelAppointmentDtoUnitKindEnum> get values =>
      _$institutionModelAppointmentDtoUnitKindEnumValues;
  static InstitutionModelAppointmentDtoUnitKindEnum valueOf(String name) =>
      _$institutionModelAppointmentDtoUnitKindEnumValueOf(name);
}

class InstitutionModelAppointmentDtoAuthorityEffectEnum extends EnumClass {
  /// An appointment creates or changes no grant. Access needs the separate grant operations.
  @BuiltValueEnumConst(wireName: r'none')
  static const InstitutionModelAppointmentDtoAuthorityEffectEnum none =
      _$institutionModelAppointmentDtoAuthorityEffectEnum_none;

  static Serializer<InstitutionModelAppointmentDtoAuthorityEffectEnum>
  get serializer =>
      _$institutionModelAppointmentDtoAuthorityEffectEnumSerializer;

  const InstitutionModelAppointmentDtoAuthorityEffectEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelAppointmentDtoAuthorityEffectEnum>
  get values => _$institutionModelAppointmentDtoAuthorityEffectEnumValues;
  static InstitutionModelAppointmentDtoAuthorityEffectEnum valueOf(
    String name,
  ) => _$institutionModelAppointmentDtoAuthorityEffectEnumValueOf(name);
}
