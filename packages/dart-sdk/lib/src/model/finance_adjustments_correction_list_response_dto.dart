//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_correction_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_correction_list_response_dto.g.dart';

/// FinanceAdjustmentsCorrectionListResponseDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [items]
/// * [nextCursor] - Pass as `after` for the next page; null on the last page
/// * [completeness] - COMPLETE only when next_cursor is null; INCOMPLETE means more matching corrections remain in the caller school
@BuiltValue()
abstract class FinanceAdjustmentsCorrectionListResponseDto
    implements
        Built<FinanceAdjustmentsCorrectionListResponseDto,
            FinanceAdjustmentsCorrectionListResponseDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<FinanceAdjustmentsCorrectionSummaryDto> get items;

  /// Pass as `after` for the next page; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// COMPLETE only when next_cursor is null; INCOMPLETE means more matching corrections remain in the caller school
  @BuiltValueField(wireName: r'completeness')
  FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum get completeness;
  // enum completenessEnum {  COMPLETE,  INCOMPLETE,  };

  FinanceAdjustmentsCorrectionListResponseDto._();

  factory FinanceAdjustmentsCorrectionListResponseDto(
          [void updates(
              FinanceAdjustmentsCorrectionListResponseDtoBuilder b)]) =
      _$FinanceAdjustmentsCorrectionListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsCorrectionListResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsCorrectionListResponseDto>
      get serializer =>
          _$FinanceAdjustmentsCorrectionListResponseDtoSerializer();
}

class _$FinanceAdjustmentsCorrectionListResponseDtoSerializer
    implements
        PrimitiveSerializer<FinanceAdjustmentsCorrectionListResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsCorrectionListResponseDto,
    _$FinanceAdjustmentsCorrectionListResponseDto
  ];

  @override
  final String wireName = r'FinanceAdjustmentsCorrectionListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsCorrectionListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(FinanceAdjustmentsCorrectionSummaryDto)]),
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
      specifiedType: const FullType(
          FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsCorrectionListResponseDto object, {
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
    required FinanceAdjustmentsCorrectionListResponseDtoBuilder result,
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
                FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum),
          ) as FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(FinanceAdjustmentsCorrectionSummaryDto)]),
          ) as BuiltList<FinanceAdjustmentsCorrectionSummaryDto>;
          result.items.replace(valueDes);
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
                FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum),
          ) as FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum;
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
  FinanceAdjustmentsCorrectionListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsCorrectionListResponseDtoBuilder();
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

class FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum
    extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum
      LIVE_KEYSET =
      _$financeAdjustmentsCorrectionListResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum>
      get serializer =>
          _$financeAdjustmentsCorrectionListResponseDtoPaginationEnumSerializer;

  const FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum>
      get values =>
          _$financeAdjustmentsCorrectionListResponseDtoPaginationEnumValues;
  static FinanceAdjustmentsCorrectionListResponseDtoPaginationEnum valueOf(
          String name) =>
      _$financeAdjustmentsCorrectionListResponseDtoPaginationEnumValueOf(name);
}

class FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum
    extends EnumClass {
  /// COMPLETE only when next_cursor is null; INCOMPLETE means more matching corrections remain in the caller school
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum
      COMPLETE =
      _$financeAdjustmentsCorrectionListResponseDtoCompletenessEnum_COMPLETE;

  /// COMPLETE only when next_cursor is null; INCOMPLETE means more matching corrections remain in the caller school
  @BuiltValueEnumConst(wireName: r'INCOMPLETE')
  static const FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum
      INCOMPLETE =
      _$financeAdjustmentsCorrectionListResponseDtoCompletenessEnum_INCOMPLETE;

  static Serializer<FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum>
      get serializer =>
          _$financeAdjustmentsCorrectionListResponseDtoCompletenessEnumSerializer;

  const FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum._(
      String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum>
      get values =>
          _$financeAdjustmentsCorrectionListResponseDtoCompletenessEnumValues;
  static FinanceAdjustmentsCorrectionListResponseDtoCompletenessEnum valueOf(
          String name) =>
      _$financeAdjustmentsCorrectionListResponseDtoCompletenessEnumValueOf(
          name);
}
