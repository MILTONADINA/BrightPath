//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/clinical_encounter_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_encounter_create_result_dto.g.dart';

/// ClinicalEncounterCreateResultDto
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
/// * [replayed] - True when this response replays an earlier committed create
@BuiltValue()
abstract class ClinicalEncounterCreateResultDto
    implements
        Built<
          ClinicalEncounterCreateResultDto,
          ClinicalEncounterCreateResultDtoBuilder
        > {
  /// Contract version of this DTO
  @BuiltValueField(wireName: r'schema_version')
  ClinicalEncounterCreateResultDtoSchemaVersionEnum get schemaVersion;
  // enum schemaVersionEnum {  1,  };

  /// Stable encounter identity
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Current encounter version
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  ClinicalEncounterCreateResultDtoStatusEnum get status;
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
  ClinicalEncounterCreateResultDtoProjectionEnum get projection;
  // enum projectionEnum {  clinical,  general,  };

  /// Present only for the clinical projection. Null for the general projection and on create responses (the content is never echoed back).
  @BuiltValueField(wireName: r'clinical')
  ClinicalEncounterContentDto? get clinical;

  /// True when this response replays an earlier committed create
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalEncounterCreateResultDto._();

  factory ClinicalEncounterCreateResultDto([
    void updates(ClinicalEncounterCreateResultDtoBuilder b),
  ]) = _$ClinicalEncounterCreateResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalEncounterCreateResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalEncounterCreateResultDto> get serializer =>
      _$ClinicalEncounterCreateResultDtoSerializer();
}

class _$ClinicalEncounterCreateResultDtoSerializer
    implements PrimitiveSerializer<ClinicalEncounterCreateResultDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalEncounterCreateResultDto,
    _$ClinicalEncounterCreateResultDto,
  ];

  @override
  final String wireName = r'ClinicalEncounterCreateResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalEncounterCreateResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(
        ClinicalEncounterCreateResultDtoSchemaVersionEnum,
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
      specifiedType: const FullType(ClinicalEncounterCreateResultDtoStatusEnum),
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
      specifiedType: const FullType(
        ClinicalEncounterCreateResultDtoProjectionEnum,
      ),
    );
    yield r'clinical';
    yield object.clinical == null
        ? null
        : serializers.serialize(
            object.clinical,
            specifiedType: const FullType.nullable(ClinicalEncounterContentDto),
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
    ClinicalEncounterCreateResultDto object, {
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
    required ClinicalEncounterCreateResultDtoBuilder result,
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
                      ClinicalEncounterCreateResultDtoSchemaVersionEnum,
                    ),
                  )
                  as ClinicalEncounterCreateResultDtoSchemaVersionEnum;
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
                      ClinicalEncounterCreateResultDtoStatusEnum,
                    ),
                  )
                  as ClinicalEncounterCreateResultDtoStatusEnum;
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
                      ClinicalEncounterCreateResultDtoProjectionEnum,
                    ),
                  )
                  as ClinicalEncounterCreateResultDtoProjectionEnum;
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
  ClinicalEncounterCreateResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalEncounterCreateResultDtoBuilder();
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

class ClinicalEncounterCreateResultDtoSchemaVersionEnum extends EnumClass {
  /// Contract version of this DTO
  @BuiltValueEnumConst(wireName: r'1')
  static const ClinicalEncounterCreateResultDtoSchemaVersionEnum n1 =
      _$clinicalEncounterCreateResultDtoSchemaVersionEnum_n1;

  static Serializer<ClinicalEncounterCreateResultDtoSchemaVersionEnum>
  get serializer =>
      _$clinicalEncounterCreateResultDtoSchemaVersionEnumSerializer;

  const ClinicalEncounterCreateResultDtoSchemaVersionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalEncounterCreateResultDtoSchemaVersionEnum>
  get values => _$clinicalEncounterCreateResultDtoSchemaVersionEnumValues;
  static ClinicalEncounterCreateResultDtoSchemaVersionEnum valueOf(
    String name,
  ) => _$clinicalEncounterCreateResultDtoSchemaVersionEnumValueOf(name);
}

class ClinicalEncounterCreateResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'observation')
  static const ClinicalEncounterCreateResultDtoStatusEnum observation =
      _$clinicalEncounterCreateResultDtoStatusEnum_observation;
  @BuiltValueEnumConst(wireName: r'discharged')
  static const ClinicalEncounterCreateResultDtoStatusEnum discharged =
      _$clinicalEncounterCreateResultDtoStatusEnum_discharged;
  @BuiltValueEnumConst(wireName: r'admitted')
  static const ClinicalEncounterCreateResultDtoStatusEnum admitted =
      _$clinicalEncounterCreateResultDtoStatusEnum_admitted;
  @BuiltValueEnumConst(wireName: r'referred')
  static const ClinicalEncounterCreateResultDtoStatusEnum referred =
      _$clinicalEncounterCreateResultDtoStatusEnum_referred;

  static Serializer<ClinicalEncounterCreateResultDtoStatusEnum>
  get serializer => _$clinicalEncounterCreateResultDtoStatusEnumSerializer;

  const ClinicalEncounterCreateResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ClinicalEncounterCreateResultDtoStatusEnum> get values =>
      _$clinicalEncounterCreateResultDtoStatusEnumValues;
  static ClinicalEncounterCreateResultDtoStatusEnum valueOf(String name) =>
      _$clinicalEncounterCreateResultDtoStatusEnumValueOf(name);
}

class ClinicalEncounterCreateResultDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clinical')
  static const ClinicalEncounterCreateResultDtoProjectionEnum clinical =
      _$clinicalEncounterCreateResultDtoProjectionEnum_clinical;
  @BuiltValueEnumConst(wireName: r'general')
  static const ClinicalEncounterCreateResultDtoProjectionEnum general =
      _$clinicalEncounterCreateResultDtoProjectionEnum_general;

  static Serializer<ClinicalEncounterCreateResultDtoProjectionEnum>
  get serializer => _$clinicalEncounterCreateResultDtoProjectionEnumSerializer;

  const ClinicalEncounterCreateResultDtoProjectionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalEncounterCreateResultDtoProjectionEnum> get values =>
      _$clinicalEncounterCreateResultDtoProjectionEnumValues;
  static ClinicalEncounterCreateResultDtoProjectionEnum valueOf(String name) =>
      _$clinicalEncounterCreateResultDtoProjectionEnumValueOf(name);
}
