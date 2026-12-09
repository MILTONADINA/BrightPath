//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_delivery_notice_dto.g.dart';

/// CohortExportDeliveryNoticeDto
///
/// Properties:
/// * [exportId]
/// * [purpose]
/// * [capabilityExpiresAt] - Accepted capability expiry (ISO 8601)
/// * [expiryStatement]
/// * [irreversibilityNoticeKey]
@BuiltValue()
abstract class CohortExportDeliveryNoticeDto
    implements
        Built<
          CohortExportDeliveryNoticeDto,
          CohortExportDeliveryNoticeDtoBuilder
        > {
  @BuiltValueField(wireName: r'export_id')
  String get exportId;

  @BuiltValueField(wireName: r'purpose')
  CohortExportDeliveryNoticeDtoPurposeEnum get purpose;
  // enum purposeEnum {  DATA_SUBJECT_PORTABILITY,  ADMINISTRATIVE_REPORT,  REGULATOR_HANDOVER,  SUPPORT_EVIDENCE,  };

  /// Accepted capability expiry (ISO 8601)
  @BuiltValueField(wireName: r'capability_expires_at')
  String get capabilityExpiresAt;

  @BuiltValueField(wireName: r'expiry_statement')
  String get expiryStatement;

  @BuiltValueField(wireName: r'irreversibility_notice_key')
  String get irreversibilityNoticeKey;

  CohortExportDeliveryNoticeDto._();

  factory CohortExportDeliveryNoticeDto([
    void updates(CohortExportDeliveryNoticeDtoBuilder b),
  ]) = _$CohortExportDeliveryNoticeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportDeliveryNoticeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportDeliveryNoticeDto> get serializer =>
      _$CohortExportDeliveryNoticeDtoSerializer();
}

class _$CohortExportDeliveryNoticeDtoSerializer
    implements PrimitiveSerializer<CohortExportDeliveryNoticeDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportDeliveryNoticeDto,
    _$CohortExportDeliveryNoticeDto,
  ];

  @override
  final String wireName = r'CohortExportDeliveryNoticeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportDeliveryNoticeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'export_id';
    yield serializers.serialize(
      object.exportId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CohortExportDeliveryNoticeDtoPurposeEnum),
    );
    yield r'capability_expires_at';
    yield serializers.serialize(
      object.capabilityExpiresAt,
      specifiedType: const FullType(String),
    );
    yield r'expiry_statement';
    yield serializers.serialize(
      object.expiryStatement,
      specifiedType: const FullType(String),
    );
    yield r'irreversibility_notice_key';
    yield serializers.serialize(
      object.irreversibilityNoticeKey,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportDeliveryNoticeDto object, {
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
    required CohortExportDeliveryNoticeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'export_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exportId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportDeliveryNoticeDtoPurposeEnum,
                    ),
                  )
                  as CohortExportDeliveryNoticeDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'capability_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capabilityExpiresAt = valueDes;
          break;
        case r'expiry_statement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiryStatement = valueDes;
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
  CohortExportDeliveryNoticeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportDeliveryNoticeDtoBuilder();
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

class CohortExportDeliveryNoticeDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATA_SUBJECT_PORTABILITY')
  static const CohortExportDeliveryNoticeDtoPurposeEnum
  DATA_SUBJECT_PORTABILITY =
      _$cohortExportDeliveryNoticeDtoPurposeEnum_DATA_SUBJECT_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'ADMINISTRATIVE_REPORT')
  static const CohortExportDeliveryNoticeDtoPurposeEnum ADMINISTRATIVE_REPORT =
      _$cohortExportDeliveryNoticeDtoPurposeEnum_ADMINISTRATIVE_REPORT;
  @BuiltValueEnumConst(wireName: r'REGULATOR_HANDOVER')
  static const CohortExportDeliveryNoticeDtoPurposeEnum REGULATOR_HANDOVER =
      _$cohortExportDeliveryNoticeDtoPurposeEnum_REGULATOR_HANDOVER;
  @BuiltValueEnumConst(wireName: r'SUPPORT_EVIDENCE')
  static const CohortExportDeliveryNoticeDtoPurposeEnum SUPPORT_EVIDENCE =
      _$cohortExportDeliveryNoticeDtoPurposeEnum_SUPPORT_EVIDENCE;

  static Serializer<CohortExportDeliveryNoticeDtoPurposeEnum> get serializer =>
      _$cohortExportDeliveryNoticeDtoPurposeEnumSerializer;

  const CohortExportDeliveryNoticeDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CohortExportDeliveryNoticeDtoPurposeEnum> get values =>
      _$cohortExportDeliveryNoticeDtoPurposeEnumValues;
  static CohortExportDeliveryNoticeDtoPurposeEnum valueOf(String name) =>
      _$cohortExportDeliveryNoticeDtoPurposeEnumValueOf(name);
}
