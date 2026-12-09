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
/// * [items]
/// * [nextCursor]
/// * [completeness] - COMPLETE: every credit the caller may read is reachable through next_cursor. No total is given, so a count never reveals a learner the caller may not see
@BuiltValue()
abstract class FinanceAdjustmentsSponsorCreditPageDto
    implements
        Built<
          FinanceAdjustmentsSponsorCreditPageDto,
          FinanceAdjustmentsSponsorCreditPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<FinanceAdjustmentsSponsorCreditDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// COMPLETE: every credit the caller may read is reachable through next_cursor. No total is given, so a count never reveals a learner the caller may not see
  @BuiltValueField(wireName: r'completeness')
  FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum get completeness;
  // enum completenessEnum {  COMPLETE,  };

  FinanceAdjustmentsSponsorCreditPageDto._();

  factory FinanceAdjustmentsSponsorCreditPageDto([
    void updates(FinanceAdjustmentsSponsorCreditPageDtoBuilder b),
  ]) = _$FinanceAdjustmentsSponsorCreditPageDto;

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
    _$FinanceAdjustmentsSponsorCreditPageDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsSponsorCreditPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsSponsorCreditPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceAdjustmentsSponsorCreditDto),
      ]),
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
        FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsSponsorCreditPageDto object, {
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
    required FinanceAdjustmentsSponsorCreditPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceAdjustmentsSponsorCreditDto),
                    ]),
                  )
                  as BuiltList<FinanceAdjustmentsSponsorCreditDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum,
                    ),
                  )
                  as FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum;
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
  get values => _$financeAdjustmentsSponsorCreditPageDtoCompletenessEnumValues;
  static FinanceAdjustmentsSponsorCreditPageDtoCompletenessEnum valueOf(
    String name,
  ) => _$financeAdjustmentsSponsorCreditPageDtoCompletenessEnumValueOf(name);
}
