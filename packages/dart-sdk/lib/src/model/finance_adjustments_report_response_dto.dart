//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_adjustments_currency_group_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_report_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_report_response_dto.g.dart';

/// FinanceAdjustmentsReportResponseDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): every page reads the cohort fixed by as_of
/// * [asOf]
/// * [sourceVersion]
/// * [cohortDigest]
/// * [settlementCount]
/// * [currencyGroups] - Totals over the COMPLETE cohort, not the page
/// * [untrackedStates]
/// * [rows]
/// * [nextCursor]
/// * [completeness] - Totals completeness; paging never truncates a total
@BuiltValue()
abstract class FinanceAdjustmentsReportResponseDto
    implements
        Built<FinanceAdjustmentsReportResponseDto,
            FinanceAdjustmentsReportResponseDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): every page reads the cohort fixed by as_of
  @BuiltValueField(wireName: r'pagination')
  FinanceAdjustmentsReportResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  SNAPSHOT,  };

  @BuiltValueField(wireName: r'as_of')
  String get asOf;

  @BuiltValueField(wireName: r'source_version')
  String get sourceVersion;

  @BuiltValueField(wireName: r'cohort_digest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'settlement_count')
  num get settlementCount;

  /// Totals over the COMPLETE cohort, not the page
  @BuiltValueField(wireName: r'currency_groups')
  BuiltList<FinanceAdjustmentsCurrencyGroupDto> get currencyGroups;

  @BuiltValueField(wireName: r'untracked_states')
  BuiltList<String> get untrackedStates;

  @BuiltValueField(wireName: r'rows')
  BuiltList<FinanceAdjustmentsReportRowDto> get rows;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// Totals completeness; paging never truncates a total
  @BuiltValueField(wireName: r'completeness')
  FinanceAdjustmentsReportResponseDtoCompletenessEnum get completeness;
  // enum completenessEnum {  COMPLETE,  };

  FinanceAdjustmentsReportResponseDto._();

  factory FinanceAdjustmentsReportResponseDto(
          [void updates(FinanceAdjustmentsReportResponseDtoBuilder b)]) =
      _$FinanceAdjustmentsReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsReportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsReportResponseDto> get serializer =>
      _$FinanceAdjustmentsReportResponseDtoSerializer();
}

class _$FinanceAdjustmentsReportResponseDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsReportResponseDto,
    _$FinanceAdjustmentsReportResponseDto
  ];

  @override
  final String wireName = r'FinanceAdjustmentsReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(FinanceAdjustmentsReportResponseDtoPaginationEnum),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(String),
    );
    yield r'cohort_digest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'settlement_count';
    yield serializers.serialize(
      object.settlementCount,
      specifiedType: const FullType(num),
    );
    yield r'currency_groups';
    yield serializers.serialize(
      object.currencyGroups,
      specifiedType: const FullType(
          BuiltList, [FullType(FinanceAdjustmentsCurrencyGroupDto)]),
    );
    yield r'untracked_states';
    yield serializers.serialize(
      object.untrackedStates,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType:
          const FullType(BuiltList, [FullType(FinanceAdjustmentsReportRowDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType:
          const FullType(FinanceAdjustmentsReportResponseDtoCompletenessEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required FinanceAdjustmentsReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                FinanceAdjustmentsReportResponseDtoPaginationEnum),
          ) as FinanceAdjustmentsReportResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'as_of':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.asOf = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceVersion = valueDes;
          break;
        case r'cohort_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortDigest = valueDes;
          break;
        case r'settlement_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.settlementCount = valueDes;
          break;
        case r'currency_groups':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(FinanceAdjustmentsCurrencyGroupDto)]),
          ) as BuiltList<FinanceAdjustmentsCurrencyGroupDto>;
          result.currencyGroups.replace(valueDes);
          break;
        case r'untracked_states':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.untrackedStates.replace(valueDes);
          break;
        case r'rows':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(FinanceAdjustmentsReportRowDto)]),
          ) as BuiltList<FinanceAdjustmentsReportRowDto>;
          result.rows.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'completeness':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                FinanceAdjustmentsReportResponseDtoCompletenessEnum),
          ) as FinanceAdjustmentsReportResponseDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsReportResponseDtoBuilder();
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

class FinanceAdjustmentsReportResponseDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): every page reads the cohort fixed by as_of
  @BuiltValueEnumConst(wireName: r'SNAPSHOT')
  static const FinanceAdjustmentsReportResponseDtoPaginationEnum SNAPSHOT =
      _$financeAdjustmentsReportResponseDtoPaginationEnum_SNAPSHOT;

  static Serializer<FinanceAdjustmentsReportResponseDtoPaginationEnum>
      get serializer =>
          _$financeAdjustmentsReportResponseDtoPaginationEnumSerializer;

  const FinanceAdjustmentsReportResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsReportResponseDtoPaginationEnum>
      get values => _$financeAdjustmentsReportResponseDtoPaginationEnumValues;
  static FinanceAdjustmentsReportResponseDtoPaginationEnum valueOf(
          String name) =>
      _$financeAdjustmentsReportResponseDtoPaginationEnumValueOf(name);
}

class FinanceAdjustmentsReportResponseDtoCompletenessEnum extends EnumClass {
  /// Totals completeness; paging never truncates a total
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const FinanceAdjustmentsReportResponseDtoCompletenessEnum COMPLETE =
      _$financeAdjustmentsReportResponseDtoCompletenessEnum_COMPLETE;

  static Serializer<FinanceAdjustmentsReportResponseDtoCompletenessEnum>
      get serializer =>
          _$financeAdjustmentsReportResponseDtoCompletenessEnumSerializer;

  const FinanceAdjustmentsReportResponseDtoCompletenessEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsReportResponseDtoCompletenessEnum>
      get values => _$financeAdjustmentsReportResponseDtoCompletenessEnumValues;
  static FinanceAdjustmentsReportResponseDtoCompletenessEnum valueOf(
          String name) =>
      _$financeAdjustmentsReportResponseDtoCompletenessEnumValueOf(name);
}
