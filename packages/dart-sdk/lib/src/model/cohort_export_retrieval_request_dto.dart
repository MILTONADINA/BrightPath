//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_retrieval_request_dto.g.dart';

/// CohortExportRetrievalRequestDto
///
/// Properties:
/// * [intentId]
/// * [purpose]
/// * [expectedDigest] - Expected artifact digest (substitution pin)
@BuiltValue()
abstract class CohortExportRetrievalRequestDto
    implements
        Built<
          CohortExportRetrievalRequestDto,
          CohortExportRetrievalRequestDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  CohortExportRetrievalRequestDtoPurposeEnum get purpose;
  // enum purposeEnum {  DATA_SUBJECT_PORTABILITY,  ADMINISTRATIVE_REPORT,  REGULATOR_HANDOVER,  SUPPORT_EVIDENCE,  };

  /// Expected artifact digest (substitution pin)
  @BuiltValueField(wireName: r'expected_digest')
  String? get expectedDigest;

  CohortExportRetrievalRequestDto._();

  factory CohortExportRetrievalRequestDto([
    void updates(CohortExportRetrievalRequestDtoBuilder b),
  ]) = _$CohortExportRetrievalRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportRetrievalRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportRetrievalRequestDto> get serializer =>
      _$CohortExportRetrievalRequestDtoSerializer();
}

class _$CohortExportRetrievalRequestDtoSerializer
    implements PrimitiveSerializer<CohortExportRetrievalRequestDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportRetrievalRequestDto,
    _$CohortExportRetrievalRequestDto,
  ];

  @override
  final String wireName = r'CohortExportRetrievalRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportRetrievalRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CohortExportRetrievalRequestDtoPurposeEnum),
    );
    if (object.expectedDigest != null) {
      yield r'expected_digest';
      yield serializers.serialize(
        object.expectedDigest,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportRetrievalRequestDto object, {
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
    required CohortExportRetrievalRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportRetrievalRequestDtoPurposeEnum,
                    ),
                  )
                  as CohortExportRetrievalRequestDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'expected_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expectedDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortExportRetrievalRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportRetrievalRequestDtoBuilder();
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

class CohortExportRetrievalRequestDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATA_SUBJECT_PORTABILITY')
  static const CohortExportRetrievalRequestDtoPurposeEnum
  DATA_SUBJECT_PORTABILITY =
      _$cohortExportRetrievalRequestDtoPurposeEnum_DATA_SUBJECT_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'ADMINISTRATIVE_REPORT')
  static const CohortExportRetrievalRequestDtoPurposeEnum
  ADMINISTRATIVE_REPORT =
      _$cohortExportRetrievalRequestDtoPurposeEnum_ADMINISTRATIVE_REPORT;
  @BuiltValueEnumConst(wireName: r'REGULATOR_HANDOVER')
  static const CohortExportRetrievalRequestDtoPurposeEnum REGULATOR_HANDOVER =
      _$cohortExportRetrievalRequestDtoPurposeEnum_REGULATOR_HANDOVER;
  @BuiltValueEnumConst(wireName: r'SUPPORT_EVIDENCE')
  static const CohortExportRetrievalRequestDtoPurposeEnum SUPPORT_EVIDENCE =
      _$cohortExportRetrievalRequestDtoPurposeEnum_SUPPORT_EVIDENCE;

  static Serializer<CohortExportRetrievalRequestDtoPurposeEnum>
  get serializer => _$cohortExportRetrievalRequestDtoPurposeEnumSerializer;

  const CohortExportRetrievalRequestDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CohortExportRetrievalRequestDtoPurposeEnum> get values =>
      _$cohortExportRetrievalRequestDtoPurposeEnumValues;
  static CohortExportRetrievalRequestDtoPurposeEnum valueOf(String name) =>
      _$cohortExportRetrievalRequestDtoPurposeEnumValueOf(name);
}
