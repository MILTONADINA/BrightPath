//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/clinical_detail_encounter_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/clinical_encounter_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_detail_encounter_dto.g.dart';

/// ClinicalDetailEncounterDto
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
/// * [studentId] - The exact learner (student) id
/// * [versions] - Attributable version history in immutable order (version_no ascending, at most 100). Present only for the clinical projection.
/// * [versionsTruncated] - True when the history holds more than the returned 100 versions
@BuiltValue()
abstract class ClinicalDetailEncounterDto
    implements
        Built<ClinicalDetailEncounterDto, ClinicalDetailEncounterDtoBuilder> {
  /// Contract version of this DTO
  @BuiltValueField(wireName: r'schema_version')
  ClinicalDetailEncounterDtoSchemaVersionEnum get schemaVersion;
  // enum schemaVersionEnum {  1,  };

  /// Stable encounter identity
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Current encounter version
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  ClinicalDetailEncounterDtoStatusEnum get status;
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
  ClinicalDetailEncounterDtoProjectionEnum get projection;
  // enum projectionEnum {  clinical,  general,  };

  /// Present only for the clinical projection. Null for the general projection and on create responses (the content is never echoed back).
  @BuiltValueField(wireName: r'clinical')
  ClinicalEncounterContentDto? get clinical;

  /// The exact learner (student) id
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Attributable version history in immutable order (version_no ascending, at most 100). Present only for the clinical projection.
  @BuiltValueField(wireName: r'versions')
  BuiltList<ClinicalDetailEncounterVersionDto>? get versions;

  /// True when the history holds more than the returned 100 versions
  @BuiltValueField(wireName: r'versions_truncated')
  bool get versionsTruncated;

  ClinicalDetailEncounterDto._();

  factory ClinicalDetailEncounterDto([
    void updates(ClinicalDetailEncounterDtoBuilder b),
  ]) = _$ClinicalDetailEncounterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalDetailEncounterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalDetailEncounterDto> get serializer =>
      _$ClinicalDetailEncounterDtoSerializer();
}

class _$ClinicalDetailEncounterDtoSerializer
    implements PrimitiveSerializer<ClinicalDetailEncounterDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalDetailEncounterDto,
    _$ClinicalDetailEncounterDto,
  ];

  @override
  final String wireName = r'ClinicalDetailEncounterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalDetailEncounterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(
        ClinicalDetailEncounterDtoSchemaVersionEnum,
      ),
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
      specifiedType: const FullType(ClinicalDetailEncounterDtoStatusEnum),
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
      specifiedType: const FullType(ClinicalDetailEncounterDtoProjectionEnum),
    );
    yield r'clinical';
    yield object.clinical == null
        ? null
        : serializers.serialize(
            object.clinical,
            specifiedType: const FullType.nullable(ClinicalEncounterContentDto),
          );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'versions';
    yield object.versions == null
        ? null
        : serializers.serialize(
            object.versions,
            specifiedType: const FullType.nullable(BuiltList, [
              FullType(ClinicalDetailEncounterVersionDto),
            ]),
          );
    yield r'versions_truncated';
    yield serializers.serialize(
      object.versionsTruncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalDetailEncounterDto object, {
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
    required ClinicalDetailEncounterDtoBuilder result,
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
                      ClinicalDetailEncounterDtoSchemaVersionEnum,
                    ),
                  )
                  as ClinicalDetailEncounterDtoSchemaVersionEnum;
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
                      ClinicalDetailEncounterDtoStatusEnum,
                    ),
                  )
                  as ClinicalDetailEncounterDtoStatusEnum;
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
                      ClinicalDetailEncounterDtoProjectionEnum,
                    ),
                  )
                  as ClinicalDetailEncounterDtoProjectionEnum;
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(ClinicalDetailEncounterVersionDto),
                    ]),
                  )
                  as BuiltList<ClinicalDetailEncounterVersionDto>?;
          if (valueDes == null) continue;
          result.versions.replace(valueDes);
          break;
        case r'versions_truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.versionsTruncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalDetailEncounterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalDetailEncounterDtoBuilder();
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

class ClinicalDetailEncounterDtoSchemaVersionEnum extends EnumClass {
  /// Contract version of this DTO
  @BuiltValueEnumConst(wireName: r'1')
  static const ClinicalDetailEncounterDtoSchemaVersionEnum n1 =
      _$clinicalDetailEncounterDtoSchemaVersionEnum_n1;

  static Serializer<ClinicalDetailEncounterDtoSchemaVersionEnum>
  get serializer => _$clinicalDetailEncounterDtoSchemaVersionEnumSerializer;

  const ClinicalDetailEncounterDtoSchemaVersionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalDetailEncounterDtoSchemaVersionEnum> get values =>
      _$clinicalDetailEncounterDtoSchemaVersionEnumValues;
  static ClinicalDetailEncounterDtoSchemaVersionEnum valueOf(String name) =>
      _$clinicalDetailEncounterDtoSchemaVersionEnumValueOf(name);
}

class ClinicalDetailEncounterDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'observation')
  static const ClinicalDetailEncounterDtoStatusEnum observation =
      _$clinicalDetailEncounterDtoStatusEnum_observation;
  @BuiltValueEnumConst(wireName: r'discharged')
  static const ClinicalDetailEncounterDtoStatusEnum discharged =
      _$clinicalDetailEncounterDtoStatusEnum_discharged;
  @BuiltValueEnumConst(wireName: r'admitted')
  static const ClinicalDetailEncounterDtoStatusEnum admitted =
      _$clinicalDetailEncounterDtoStatusEnum_admitted;
  @BuiltValueEnumConst(wireName: r'referred')
  static const ClinicalDetailEncounterDtoStatusEnum referred =
      _$clinicalDetailEncounterDtoStatusEnum_referred;

  static Serializer<ClinicalDetailEncounterDtoStatusEnum> get serializer =>
      _$clinicalDetailEncounterDtoStatusEnumSerializer;

  const ClinicalDetailEncounterDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ClinicalDetailEncounterDtoStatusEnum> get values =>
      _$clinicalDetailEncounterDtoStatusEnumValues;
  static ClinicalDetailEncounterDtoStatusEnum valueOf(String name) =>
      _$clinicalDetailEncounterDtoStatusEnumValueOf(name);
}

class ClinicalDetailEncounterDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clinical')
  static const ClinicalDetailEncounterDtoProjectionEnum clinical =
      _$clinicalDetailEncounterDtoProjectionEnum_clinical;
  @BuiltValueEnumConst(wireName: r'general')
  static const ClinicalDetailEncounterDtoProjectionEnum general =
      _$clinicalDetailEncounterDtoProjectionEnum_general;

  static Serializer<ClinicalDetailEncounterDtoProjectionEnum> get serializer =>
      _$clinicalDetailEncounterDtoProjectionEnumSerializer;

  const ClinicalDetailEncounterDtoProjectionEnum._(String name) : super(name);

  static BuiltSet<ClinicalDetailEncounterDtoProjectionEnum> get values =>
      _$clinicalDetailEncounterDtoProjectionEnumValues;
  static ClinicalDetailEncounterDtoProjectionEnum valueOf(String name) =>
      _$clinicalDetailEncounterDtoProjectionEnumValueOf(name);
}
