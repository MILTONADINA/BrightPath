//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_export_delivery_notice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_retrieval_dto.g.dart';

/// CohortExportRetrievalDto
///
/// Properties:
/// * [retrievalId]
/// * [grantKind]
/// * [purpose]
/// * [expiresAt]
/// * [cutoffBoundary] - Proxy cutoff boundary; revocation stops at the next one
/// * [artifactDigest]
/// * [chunkBytes]
/// * [irreversibilityNoticeKey]
/// * [irreversibilityNotice]
/// * [deliveryNotice]
@BuiltValue()
abstract class CohortExportRetrievalDto
    implements
        Built<CohortExportRetrievalDto, CohortExportRetrievalDtoBuilder> {
  @BuiltValueField(wireName: r'retrieval_id')
  String get retrievalId;

  @BuiltValueField(wireName: r'grant_kind')
  CohortExportRetrievalDtoGrantKindEnum get grantKind;
  // enum grantKindEnum {  PROXY,  };

  @BuiltValueField(wireName: r'purpose')
  CohortExportRetrievalDtoPurposeEnum get purpose;
  // enum purposeEnum {  DATA_SUBJECT_PORTABILITY,  ADMINISTRATIVE_REPORT,  REGULATOR_HANDOVER,  SUPPORT_EVIDENCE,  };

  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  /// Proxy cutoff boundary; revocation stops at the next one
  @BuiltValueField(wireName: r'cutoff_boundary')
  CohortExportRetrievalDtoCutoffBoundaryEnum get cutoffBoundary;
  // enum cutoffBoundaryEnum {  CHUNK,  };

  @BuiltValueField(wireName: r'artifact_digest')
  String get artifactDigest;

  @BuiltValueField(wireName: r'chunk_bytes')
  num get chunkBytes;

  @BuiltValueField(wireName: r'irreversibility_notice_key')
  String get irreversibilityNoticeKey;

  @BuiltValueField(wireName: r'irreversibility_notice')
  String get irreversibilityNotice;

  @BuiltValueField(wireName: r'delivery_notice')
  CohortExportDeliveryNoticeDto get deliveryNotice;

  CohortExportRetrievalDto._();

  factory CohortExportRetrievalDto([
    void updates(CohortExportRetrievalDtoBuilder b),
  ]) = _$CohortExportRetrievalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportRetrievalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportRetrievalDto> get serializer =>
      _$CohortExportRetrievalDtoSerializer();
}

class _$CohortExportRetrievalDtoSerializer
    implements PrimitiveSerializer<CohortExportRetrievalDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportRetrievalDto,
    _$CohortExportRetrievalDto,
  ];

  @override
  final String wireName = r'CohortExportRetrievalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportRetrievalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'retrieval_id';
    yield serializers.serialize(
      object.retrievalId,
      specifiedType: const FullType(String),
    );
    yield r'grant_kind';
    yield serializers.serialize(
      object.grantKind,
      specifiedType: const FullType(CohortExportRetrievalDtoGrantKindEnum),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CohortExportRetrievalDtoPurposeEnum),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
    yield r'cutoff_boundary';
    yield serializers.serialize(
      object.cutoffBoundary,
      specifiedType: const FullType(CohortExportRetrievalDtoCutoffBoundaryEnum),
    );
    yield r'artifact_digest';
    yield serializers.serialize(
      object.artifactDigest,
      specifiedType: const FullType(String),
    );
    yield r'chunk_bytes';
    yield serializers.serialize(
      object.chunkBytes,
      specifiedType: const FullType(num),
    );
    yield r'irreversibility_notice_key';
    yield serializers.serialize(
      object.irreversibilityNoticeKey,
      specifiedType: const FullType(String),
    );
    yield r'irreversibility_notice';
    yield serializers.serialize(
      object.irreversibilityNotice,
      specifiedType: const FullType(String),
    );
    yield r'delivery_notice';
    yield serializers.serialize(
      object.deliveryNotice,
      specifiedType: const FullType(CohortExportDeliveryNoticeDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportRetrievalDto object, {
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
    required CohortExportRetrievalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'retrieval_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retrievalId = valueDes;
          break;
        case r'grant_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportRetrievalDtoGrantKindEnum,
                    ),
                  )
                  as CohortExportRetrievalDtoGrantKindEnum;
          result.grantKind = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportRetrievalDtoPurposeEnum,
                    ),
                  )
                  as CohortExportRetrievalDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        case r'cutoff_boundary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportRetrievalDtoCutoffBoundaryEnum,
                    ),
                  )
                  as CohortExportRetrievalDtoCutoffBoundaryEnum;
          result.cutoffBoundary = valueDes;
          break;
        case r'artifact_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.artifactDigest = valueDes;
          break;
        case r'chunk_bytes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.chunkBytes = valueDes;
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
        case r'irreversibility_notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.irreversibilityNotice = valueDes;
          break;
        case r'delivery_notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportDeliveryNoticeDto,
                    ),
                  )
                  as CohortExportDeliveryNoticeDto;
          result.deliveryNotice.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortExportRetrievalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportRetrievalDtoBuilder();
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

class CohortExportRetrievalDtoGrantKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PROXY')
  static const CohortExportRetrievalDtoGrantKindEnum PROXY =
      _$cohortExportRetrievalDtoGrantKindEnum_PROXY;

  static Serializer<CohortExportRetrievalDtoGrantKindEnum> get serializer =>
      _$cohortExportRetrievalDtoGrantKindEnumSerializer;

  const CohortExportRetrievalDtoGrantKindEnum._(String name) : super(name);

  static BuiltSet<CohortExportRetrievalDtoGrantKindEnum> get values =>
      _$cohortExportRetrievalDtoGrantKindEnumValues;
  static CohortExportRetrievalDtoGrantKindEnum valueOf(String name) =>
      _$cohortExportRetrievalDtoGrantKindEnumValueOf(name);
}

class CohortExportRetrievalDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATA_SUBJECT_PORTABILITY')
  static const CohortExportRetrievalDtoPurposeEnum DATA_SUBJECT_PORTABILITY =
      _$cohortExportRetrievalDtoPurposeEnum_DATA_SUBJECT_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'ADMINISTRATIVE_REPORT')
  static const CohortExportRetrievalDtoPurposeEnum ADMINISTRATIVE_REPORT =
      _$cohortExportRetrievalDtoPurposeEnum_ADMINISTRATIVE_REPORT;
  @BuiltValueEnumConst(wireName: r'REGULATOR_HANDOVER')
  static const CohortExportRetrievalDtoPurposeEnum REGULATOR_HANDOVER =
      _$cohortExportRetrievalDtoPurposeEnum_REGULATOR_HANDOVER;
  @BuiltValueEnumConst(wireName: r'SUPPORT_EVIDENCE')
  static const CohortExportRetrievalDtoPurposeEnum SUPPORT_EVIDENCE =
      _$cohortExportRetrievalDtoPurposeEnum_SUPPORT_EVIDENCE;

  static Serializer<CohortExportRetrievalDtoPurposeEnum> get serializer =>
      _$cohortExportRetrievalDtoPurposeEnumSerializer;

  const CohortExportRetrievalDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CohortExportRetrievalDtoPurposeEnum> get values =>
      _$cohortExportRetrievalDtoPurposeEnumValues;
  static CohortExportRetrievalDtoPurposeEnum valueOf(String name) =>
      _$cohortExportRetrievalDtoPurposeEnumValueOf(name);
}

class CohortExportRetrievalDtoCutoffBoundaryEnum extends EnumClass {
  /// Proxy cutoff boundary; revocation stops at the next one
  @BuiltValueEnumConst(wireName: r'CHUNK')
  static const CohortExportRetrievalDtoCutoffBoundaryEnum CHUNK =
      _$cohortExportRetrievalDtoCutoffBoundaryEnum_CHUNK;

  static Serializer<CohortExportRetrievalDtoCutoffBoundaryEnum>
  get serializer => _$cohortExportRetrievalDtoCutoffBoundaryEnumSerializer;

  const CohortExportRetrievalDtoCutoffBoundaryEnum._(String name) : super(name);

  static BuiltSet<CohortExportRetrievalDtoCutoffBoundaryEnum> get values =>
      _$cohortExportRetrievalDtoCutoffBoundaryEnumValues;
  static CohortExportRetrievalDtoCutoffBoundaryEnum valueOf(String name) =>
      _$cohortExportRetrievalDtoCutoffBoundaryEnumValueOf(name);
}
