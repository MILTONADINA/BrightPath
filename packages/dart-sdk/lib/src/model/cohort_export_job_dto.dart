//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_export_truncation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_job_dto.g.dart';

/// CohortExportJobDto
///
/// Properties:
/// * [id]
/// * [purpose]
/// * [catalogueOperationId]
/// * [state]
/// * [failureReason]
/// * [completeness]
/// * [cohortRowCount]
/// * [truncationEvidence]
/// * [asOf]
/// * [expiresAt]
/// * [stateAgeSeconds]
/// * [documentState]
/// * [irreversibilityNoticeKey]
@BuiltValue()
abstract class CohortExportJobDto
    implements Built<CohortExportJobDto, CohortExportJobDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'purpose')
  CohortExportJobDtoPurposeEnum get purpose;
  // enum purposeEnum {  DATA_SUBJECT_PORTABILITY,  ADMINISTRATIVE_REPORT,  REGULATOR_HANDOVER,  SUPPORT_EVIDENCE,  };

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'state')
  CohortExportJobDtoStateEnum get state;
  // enum stateEnum {  REQUESTED,  SNAPSHOT_BOUND,  GENERATING,  VERIFIED,  READY,  PARTIAL,  FAILED,  EXPIRED,  REVOKED_FOR_FUTURE_ACCESS,  PURGED,  };

  @BuiltValueField(wireName: r'failure_reason')
  String? get failureReason;

  @BuiltValueField(wireName: r'completeness')
  CohortExportJobDtoCompletenessEnum? get completeness;
  // enum completenessEnum {  COMPLETE,  PARTIAL,  };

  @BuiltValueField(wireName: r'cohort_row_count')
  num? get cohortRowCount;

  @BuiltValueField(wireName: r'truncation_evidence')
  CohortExportTruncationDto? get truncationEvidence;

  @BuiltValueField(wireName: r'as_of')
  String? get asOf;

  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  @BuiltValueField(wireName: r'state_age_seconds')
  num get stateAgeSeconds;

  @BuiltValueField(wireName: r'document_state')
  String? get documentState;

  @BuiltValueField(wireName: r'irreversibility_notice_key')
  String get irreversibilityNoticeKey;

  CohortExportJobDto._();

  factory CohortExportJobDto([void updates(CohortExportJobDtoBuilder b)]) =
      _$CohortExportJobDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportJobDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportJobDto> get serializer =>
      _$CohortExportJobDtoSerializer();
}

class _$CohortExportJobDtoSerializer
    implements PrimitiveSerializer<CohortExportJobDto> {
  @override
  final Iterable<Type> types = const [CohortExportJobDto, _$CohortExportJobDto];

  @override
  final String wireName = r'CohortExportJobDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportJobDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CohortExportJobDtoPurposeEnum),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CohortExportJobDtoStateEnum),
    );
    if (object.failureReason != null) {
      yield r'failure_reason';
      yield serializers.serialize(
        object.failureReason,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.completeness != null) {
      yield r'completeness';
      yield serializers.serialize(
        object.completeness,
        specifiedType: const FullType.nullable(
          CohortExportJobDtoCompletenessEnum,
        ),
      );
    }
    if (object.cohortRowCount != null) {
      yield r'cohort_row_count';
      yield serializers.serialize(
        object.cohortRowCount,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.truncationEvidence != null) {
      yield r'truncation_evidence';
      yield serializers.serialize(
        object.truncationEvidence,
        specifiedType: const FullType.nullable(CohortExportTruncationDto),
      );
    }
    if (object.asOf != null) {
      yield r'as_of';
      yield serializers.serialize(
        object.asOf,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'state_age_seconds';
    yield serializers.serialize(
      object.stateAgeSeconds,
      specifiedType: const FullType(num),
    );
    if (object.documentState != null) {
      yield r'document_state';
      yield serializers.serialize(
        object.documentState,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'irreversibility_notice_key';
    yield serializers.serialize(
      object.irreversibilityNoticeKey,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportJobDto object, {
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
    required CohortExportJobDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportJobDtoPurposeEnum,
                    ),
                  )
                  as CohortExportJobDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CohortExportJobDtoStateEnum),
                  )
                  as CohortExportJobDtoStateEnum;
          result.state = valueDes;
          break;
        case r'failure_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.failureReason = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CohortExportJobDtoCompletenessEnum,
                    ),
                  )
                  as CohortExportJobDtoCompletenessEnum?;
          if (valueDes == null) continue;
          result.completeness = valueDes;
          break;
        case r'cohort_row_count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.cohortRowCount = valueDes;
          break;
        case r'truncation_evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CohortExportTruncationDto,
                    ),
                  )
                  as CohortExportTruncationDto?;
          if (valueDes == null) continue;
          result.truncationEvidence.replace(valueDes);
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.asOf = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'state_age_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.stateAgeSeconds = valueDes;
          break;
        case r'document_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.documentState = valueDes;
          break;
        case r'irreversibility_notice_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.irreversibilityNoticeKey = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortExportJobDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportJobDtoBuilder();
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

class CohortExportJobDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATA_SUBJECT_PORTABILITY')
  static const CohortExportJobDtoPurposeEnum DATA_SUBJECT_PORTABILITY =
      _$cohortExportJobDtoPurposeEnum_DATA_SUBJECT_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'ADMINISTRATIVE_REPORT')
  static const CohortExportJobDtoPurposeEnum ADMINISTRATIVE_REPORT =
      _$cohortExportJobDtoPurposeEnum_ADMINISTRATIVE_REPORT;
  @BuiltValueEnumConst(wireName: r'REGULATOR_HANDOVER')
  static const CohortExportJobDtoPurposeEnum REGULATOR_HANDOVER =
      _$cohortExportJobDtoPurposeEnum_REGULATOR_HANDOVER;
  @BuiltValueEnumConst(wireName: r'SUPPORT_EVIDENCE')
  static const CohortExportJobDtoPurposeEnum SUPPORT_EVIDENCE =
      _$cohortExportJobDtoPurposeEnum_SUPPORT_EVIDENCE;

  static Serializer<CohortExportJobDtoPurposeEnum> get serializer =>
      _$cohortExportJobDtoPurposeEnumSerializer;

  const CohortExportJobDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CohortExportJobDtoPurposeEnum> get values =>
      _$cohortExportJobDtoPurposeEnumValues;
  static CohortExportJobDtoPurposeEnum valueOf(String name) =>
      _$cohortExportJobDtoPurposeEnumValueOf(name);
}

class CohortExportJobDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUESTED')
  static const CohortExportJobDtoStateEnum REQUESTED =
      _$cohortExportJobDtoStateEnum_REQUESTED;
  @BuiltValueEnumConst(wireName: r'SNAPSHOT_BOUND')
  static const CohortExportJobDtoStateEnum SNAPSHOT_BOUND =
      _$cohortExportJobDtoStateEnum_SNAPSHOT_BOUND;
  @BuiltValueEnumConst(wireName: r'GENERATING')
  static const CohortExportJobDtoStateEnum GENERATING =
      _$cohortExportJobDtoStateEnum_GENERATING;
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const CohortExportJobDtoStateEnum VERIFIED =
      _$cohortExportJobDtoStateEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'READY')
  static const CohortExportJobDtoStateEnum READY =
      _$cohortExportJobDtoStateEnum_READY;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const CohortExportJobDtoStateEnum PARTIAL =
      _$cohortExportJobDtoStateEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const CohortExportJobDtoStateEnum FAILED =
      _$cohortExportJobDtoStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const CohortExportJobDtoStateEnum EXPIRED =
      _$cohortExportJobDtoStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'REVOKED_FOR_FUTURE_ACCESS')
  static const CohortExportJobDtoStateEnum REVOKED_FOR_FUTURE_ACCESS =
      _$cohortExportJobDtoStateEnum_REVOKED_FOR_FUTURE_ACCESS;
  @BuiltValueEnumConst(wireName: r'PURGED')
  static const CohortExportJobDtoStateEnum PURGED =
      _$cohortExportJobDtoStateEnum_PURGED;

  static Serializer<CohortExportJobDtoStateEnum> get serializer =>
      _$cohortExportJobDtoStateEnumSerializer;

  const CohortExportJobDtoStateEnum._(String name) : super(name);

  static BuiltSet<CohortExportJobDtoStateEnum> get values =>
      _$cohortExportJobDtoStateEnumValues;
  static CohortExportJobDtoStateEnum valueOf(String name) =>
      _$cohortExportJobDtoStateEnumValueOf(name);
}

class CohortExportJobDtoCompletenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const CohortExportJobDtoCompletenessEnum COMPLETE =
      _$cohortExportJobDtoCompletenessEnum_COMPLETE;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const CohortExportJobDtoCompletenessEnum PARTIAL =
      _$cohortExportJobDtoCompletenessEnum_PARTIAL;

  static Serializer<CohortExportJobDtoCompletenessEnum> get serializer =>
      _$cohortExportJobDtoCompletenessEnumSerializer;

  const CohortExportJobDtoCompletenessEnum._(String name) : super(name);

  static BuiltSet<CohortExportJobDtoCompletenessEnum> get values =>
      _$cohortExportJobDtoCompletenessEnumValues;
  static CohortExportJobDtoCompletenessEnum valueOf(String name) =>
      _$cohortExportJobDtoCompletenessEnumValueOf(name);
}
