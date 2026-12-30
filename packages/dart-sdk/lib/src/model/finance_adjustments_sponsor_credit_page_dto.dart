//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_sponsor_credit_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_sponsor_credit_page_dto.g.dart';

/// FinanceAdjustmentsSponsorCreditPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [items]
/// * [nextCursor]
/// * [completeness] - COMPLETE: every credit the caller may read is reachable through next_cursor. No total is given, so a count never reveals a learner the caller may not see
@BuiltValue()
abstract class FinanceAdjustmentsSponsorCreditPageDto
    implements
        Built<FinanceAdjustmentsSponsorCreditPageDto,
            FinanceAdjustmentsSponsorCreditPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<FinanceAdjustmentsSponsorCreditDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// COMPLETE: every credit the caller may read is reachable through next_cursor. No total is given, so a count never reveals a learner the caller may not see
  @BuiltValueField(wireName: r'completeness')
  FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum get completeness;
  // enum completenessEnum {  COMPLETE,  };

  FinanceAdjustmentsSponsorCreditPageDto._();

  factory FinanceAdjustmentsSponsorCreditPageDto(
          [void updates(FinanceAdjustmentsSponsorCreditPageDtoBuilder b)]) =
      _$FinanceAdjustmentsSponsorCreditPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsSponsorCreditPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsSponsorCreditPageDto> get serializer =>
      _$FinanceAdjustmentsSponsorCreditPageDtoSerializer();
}

class _$FinanceAdjustmentsSponsorCreditPageDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsSponsorCreditPageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsSponsorCreditPageDto,
    _$FinanceAdjustmentsSponsorCreditPageDto
  ];

  @override
  final String wireName = r'FinanceAdjustmentsSponsorCreditPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsSponsorCreditPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(FinanceAdjustmentsSponsorCreditDto)]),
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
          FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsSponsorCreditPageDto object, {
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
    required FinanceAdjustmentsSponsorCreditPageDtoBuilder result,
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
                FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum),
          ) as FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(FinanceAdjustmentsSponsorCreditDto)]),
          ) as BuiltList<FinanceAdjustmentsSponsorCreditDto>;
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
                FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum),
          ) as FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum;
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
  FinanceAdjustmentsSponsorCreditPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsSponsorCreditPageDtoBuilder();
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

class FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum
      LIVE_KEYSET =
      _$financeAdjustmentsSponsorCreditPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum>
      get serializer =>
          _$financeAdjustmentsSponsorCreditPageDtoPaginationEnumSerializer;

  const FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum>
      get values =>
          _$financeAdjustmentsSponsorCreditPageDtoPaginationEnumValues;
  static FinanceAdjustmentsSponsorCreditPageDtoPaginationEnum valueOf(
          String name) =>
      _$financeAdjustmentsSponsorCreditPageDtoPaginationEnumValueOf(name);
}

class FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum extends EnumClass {
  /// COMPLETE: every credit the caller may read is reachable through next_cursor. No total is given, so a count never reveals a learner the caller may not see
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum COMPLETE =
      _$financeAdjustmentsSponsorCreditPageDtoCompletenessEnum_COMPLETE;

  static Serializer<FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum>
      get serializer =>
          _$financeAdjustmentsSponsorCreditPageDtoCompletenessEnumSerializer;

  const FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum>
      get values =>
          _$financeAdjustmentsSponsorCreditPageDtoCompletenessEnumValues;
  static FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum valueOf(
          String name) =>
      _$financeAdjustmentsSponsorCreditPageDtoCompletenessEnumValueOf(name);
}
