//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_request_dto.g.dart';

/// CohortExportRequestDto
///
/// Properties:
/// * [purpose]
/// * [organizationId] - The one school leaf the cohort belongs to
/// * [filters] - Allow-listed filters per purpose; unknown keys are refused
/// * [format]
/// * [locale]
/// * [recipientIds] - Confirmed recipients
/// * [intentId] - Client intent id, bound to the request digest
@BuiltValue()
abstract class CohortExportRequestDto
    implements Built<CohortExportRequestDto, CohortExportRequestDtoBuilder> {
  @BuiltValueField(wireName: r'purpose')
  CohortExportRequestDtoPurposeEnum get purpose;
  // enum purposeEnum {  DATA_SUBJECT_PORTABILITY,  ADMINISTRATIVE_REPORT,  REGULATOR_HANDOVER,  SUPPORT_EVIDENCE,  };

  /// The one school leaf the cohort belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Allow-listed filters per purpose; unknown keys are refused
  @BuiltValueField(wireName: r'filters')
  BuiltMap<String, String> get filters;

  @BuiltValueField(wireName: r'format')
  CohortExportRequestDtoFormatEnum get format;
  // enum formatEnum {  csv,  };

  @BuiltValueField(wireName: r'locale')
  String get locale;

  /// Confirmed recipients
  @BuiltValueField(wireName: r'recipient_ids')
  BuiltList<String> get recipientIds;

  /// Client intent id, bound to the request digest
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CohortExportRequestDto._();

  factory CohortExportRequestDto([
    void updates(CohortExportRequestDtoBuilder b),
  ]) = _$CohortExportRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportRequestDto> get serializer =>
      _$CohortExportRequestDtoSerializer();
}

class _$CohortExportRequestDtoSerializer
    implements PrimitiveSerializer<CohortExportRequestDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportRequestDto,
    _$CohortExportRequestDto,
  ];

  @override
  final String wireName = r'CohortExportRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CohortExportRequestDtoPurposeEnum),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'filters';
    yield serializers.serialize(
      object.filters,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(String),
      ]),
    );
    yield r'format';
    yield serializers.serialize(
      object.format,
      specifiedType: const FullType(CohortExportRequestDtoFormatEnum),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    yield r'recipient_ids';
    yield serializers.serialize(
      object.recipientIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportRequestDto object, {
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
    required CohortExportRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportRequestDtoPurposeEnum,
                    ),
                  )
                  as CohortExportRequestDtoPurposeEnum;
          result.purpose = valueDes;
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
        case r'filters':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.filters.replace(valueDes);
          break;
        case r'format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportRequestDtoFormatEnum,
                    ),
                  )
                  as CohortExportRequestDtoFormatEnum;
          result.format = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'recipient_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.recipientIds.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortExportRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportRequestDtoBuilder();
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

class CohortExportRequestDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATA_SUBJECT_PORTABILITY')
  static const CohortExportRequestDtoPurposeEnum DATA_SUBJECT_PORTABILITY =
      _$cohortExportRequestDtoPurposeEnum_DATA_SUBJECT_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'ADMINISTRATIVE_REPORT')
  static const CohortExportRequestDtoPurposeEnum ADMINISTRATIVE_REPORT =
      _$cohortExportRequestDtoPurposeEnum_ADMINISTRATIVE_REPORT;
  @BuiltValueEnumConst(wireName: r'REGULATOR_HANDOVER')
  static const CohortExportRequestDtoPurposeEnum REGULATOR_HANDOVER =
      _$cohortExportRequestDtoPurposeEnum_REGULATOR_HANDOVER;
  @BuiltValueEnumConst(wireName: r'SUPPORT_EVIDENCE')
  static const CohortExportRequestDtoPurposeEnum SUPPORT_EVIDENCE =
      _$cohortExportRequestDtoPurposeEnum_SUPPORT_EVIDENCE;

  static Serializer<CohortExportRequestDtoPurposeEnum> get serializer =>
      _$cohortExportRequestDtoPurposeEnumSerializer;

  const CohortExportRequestDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CohortExportRequestDtoPurposeEnum> get values =>
      _$cohortExportRequestDtoPurposeEnumValues;
  static CohortExportRequestDtoPurposeEnum valueOf(String name) =>
      _$cohortExportRequestDtoPurposeEnumValueOf(name);
}

class CohortExportRequestDtoFormatEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'csv')
  static const CohortExportRequestDtoFormatEnum csv =
      _$cohortExportRequestDtoFormatEnum_csv;

  static Serializer<CohortExportRequestDtoFormatEnum> get serializer =>
      _$cohortExportRequestDtoFormatEnumSerializer;

  const CohortExportRequestDtoFormatEnum._(String name) : super(name);

  static BuiltSet<CohortExportRequestDtoFormatEnum> get values =>
      _$cohortExportRequestDtoFormatEnumValues;
  static CohortExportRequestDtoFormatEnum valueOf(String name) =>
      _$cohortExportRequestDtoFormatEnumValueOf(name);
}
