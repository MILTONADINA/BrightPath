//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/clinical_encounter_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_encounter_dto.g.dart';

/// ClinicalEncounterDto
///
/// Properties:
/// * [schemaVersion] - Contract version of this DTO
/// * [id] - Stable encounter identity
/// * [versionNo] - Current encounter version
/// * [status]
/// * [visitDate]
/// * [visitTime]
/// * [returnToClass] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [createdAt]
/// * [updatedAt]
/// * [projection]
/// * [clinical] - Present only for the clinical projection. Null for the general projection and on create responses (the content is never echoed back).
@BuiltValue()
abstract class ClinicalEncounterDto
    implements Built<ClinicalEncounterDto, ClinicalEncounterDtoBuilder> {
  /// Contract version of this DTO
  @BuiltValueField(wireName: r'schema_version')
  ClinicalEncounterDtoSchemaVersionEnum get schemaVersion;
  // enum schemaVersionEnum {  1,  };

  /// Stable encounter identity
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Current encounter version
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  ClinicalEncounterDtoStatusEnum get status;
  // enum statusEnum {  observation,  discharged,  admitted,  referred,  };

  @BuiltValueField(wireName: r'visit_date')
  String? get visitDate;

  @BuiltValueField(wireName: r'visit_time')
  String? get visitTime;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'return_to_class')
  bool? get returnToClass;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  @BuiltValueField(wireName: r'projection')
  ClinicalEncounterDtoProjectionEnum get projection;
  // enum projectionEnum {  clinical,  general,  };

  /// Present only for the clinical projection. Null for the general projection and on create responses (the content is never echoed back).
  @BuiltValueField(wireName: r'clinical')
  ClinicalEncounterContentDto? get clinical;

  ClinicalEncounterDto._();

  factory ClinicalEncounterDto([void updates(ClinicalEncounterDtoBuilder b)]) =
      _$ClinicalEncounterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalEncounterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalEncounterDto> get serializer =>
      _$ClinicalEncounterDtoSerializer();
}

class _$ClinicalEncounterDtoSerializer
    implements PrimitiveSerializer<ClinicalEncounterDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalEncounterDto,
    _$ClinicalEncounterDto,
  ];

  @override
  final String wireName = r'ClinicalEncounterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalEncounterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(ClinicalEncounterDtoSchemaVersionEnum),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ClinicalEncounterDtoStatusEnum),
    );
    yield r'visit_date';
    yield object.visitDate == null
        ? null
        : serializers.serialize(
            object.visitDate,
            specifiedType: const FullType.nullable(String),
          );
    yield r'visit_time';
    yield object.visitTime == null
        ? null
        : serializers.serialize(
            object.visitTime,
            specifiedType: const FullType.nullable(String),
          );
    yield r'return_to_class';
    yield object.returnToClass == null
        ? null
        : serializers.serialize(
            object.returnToClass,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(ClinicalEncounterDtoProjectionEnum),
    );
    yield r'clinical';
    yield object.clinical == null
        ? null
        : serializers.serialize(
            object.clinical,
            specifiedType: const FullType.nullable(ClinicalEncounterContentDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalEncounterDto object, {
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
    required ClinicalEncounterDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalEncounterDtoSchemaVersionEnum,
                    ),
                  )
                  as ClinicalEncounterDtoSchemaVersionEnum;
          result.schemaVersion = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalEncounterDtoStatusEnum,
                    ),
                  )
                  as ClinicalEncounterDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'visit_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.visitDate = valueDes;
          break;
        case r'visit_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.visitTime = valueDes;
          break;
        case r'return_to_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.returnToClass = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalEncounterDtoProjectionEnum,
                    ),
                  )
                  as ClinicalEncounterDtoProjectionEnum;
          result.projection = valueDes;
          break;
        case r'clinical':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ClinicalEncounterContentDto,
                    ),
                  )
                  as ClinicalEncounterContentDto?;
          if (valueDes == null) continue;
          result.clinical.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalEncounterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalEncounterDtoBuilder();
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

class ClinicalEncounterDtoSchemaVersionEnum extends EnumClass {
  /// Contract version of this DTO
  @BuiltValueEnumConst(wireName: r'1')
  static const ClinicalEncounterDtoSchemaVersionEnum n1 =
      _$clinicalEncounterDtoSchemaVersionEnum_n1;

  static Serializer<ClinicalEncounterDtoSchemaVersionEnum> get serializer =>
      _$clinicalEncounterDtoSchemaVersionEnumSerializer;

  const ClinicalEncounterDtoSchemaVersionEnum._(String name) : super(name);

  static BuiltSet<ClinicalEncounterDtoSchemaVersionEnum> get values =>
      _$clinicalEncounterDtoSchemaVersionEnumValues;
  static ClinicalEncounterDtoSchemaVersionEnum valueOf(String name) =>
      _$clinicalEncounterDtoSchemaVersionEnumValueOf(name);
}

class ClinicalEncounterDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'observation')
  static const ClinicalEncounterDtoStatusEnum observation =
      _$clinicalEncounterDtoStatusEnum_observation;
  @BuiltValueEnumConst(wireName: r'discharged')
  static const ClinicalEncounterDtoStatusEnum discharged =
      _$clinicalEncounterDtoStatusEnum_discharged;
  @BuiltValueEnumConst(wireName: r'admitted')
  static const ClinicalEncounterDtoStatusEnum admitted =
      _$clinicalEncounterDtoStatusEnum_admitted;
  @BuiltValueEnumConst(wireName: r'referred')
  static const ClinicalEncounterDtoStatusEnum referred =
      _$clinicalEncounterDtoStatusEnum_referred;

  static Serializer<ClinicalEncounterDtoStatusEnum> get serializer =>
      _$clinicalEncounterDtoStatusEnumSerializer;

  const ClinicalEncounterDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ClinicalEncounterDtoStatusEnum> get values =>
      _$clinicalEncounterDtoStatusEnumValues;
  static ClinicalEncounterDtoStatusEnum valueOf(String name) =>
      _$clinicalEncounterDtoStatusEnumValueOf(name);
}

class ClinicalEncounterDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clinical')
  static const ClinicalEncounterDtoProjectionEnum clinical =
      _$clinicalEncounterDtoProjectionEnum_clinical;
  @BuiltValueEnumConst(wireName: r'general')
  static const ClinicalEncounterDtoProjectionEnum general =
      _$clinicalEncounterDtoProjectionEnum_general;

  static Serializer<ClinicalEncounterDtoProjectionEnum> get serializer =>
      _$clinicalEncounterDtoProjectionEnumSerializer;

  const ClinicalEncounterDtoProjectionEnum._(String name) : super(name);

  static BuiltSet<ClinicalEncounterDtoProjectionEnum> get values =>
      _$clinicalEncounterDtoProjectionEnumValues;
  static ClinicalEncounterDtoProjectionEnum valueOf(String name) =>
      _$clinicalEncounterDtoProjectionEnumValueOf(name);
}
