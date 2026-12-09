//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_sponsor_credit_dto.g.dart';

/// FinanceAdjustmentsSponsorCreditDto
///
/// Properties:
/// * [creditId]
/// * [awardId] - The award this credit funds
/// * [amount] - Exact decimal string
/// * [currency]
/// * [status]
/// * [awardedAt]
/// * [appliedAt]
@BuiltValue()
abstract class FinanceAdjustmentsSponsorCreditDto
    implements
        Built<
          FinanceAdjustmentsSponsorCreditDto,
          FinanceAdjustmentsSponsorCreditDtoBuilder
        > {
  @BuiltValueField(wireName: r'credit_id')
  String get creditId;

  /// The award this credit funds
  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  FinanceAdjustmentsSponsorCreditDtoStatusEnum get status;
  // enum statusEnum {  applied,  };

  @BuiltValueField(wireName: r'awarded_at')
  DateTime get awardedAt;

  @BuiltValueField(wireName: r'applied_at')
  DateTime get appliedAt;

  FinanceAdjustmentsSponsorCreditDto._();

  factory FinanceAdjustmentsSponsorCreditDto([
    void updates(FinanceAdjustmentsSponsorCreditDtoBuilder b),
  ]) = _$FinanceAdjustmentsSponsorCreditDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsSponsorCreditDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsSponsorCreditDto> get serializer =>
      _$FinanceAdjustmentsSponsorCreditDtoSerializer();
}

class _$FinanceAdjustmentsSponsorCreditDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsSponsorCreditDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsSponsorCreditDto,
    _$FinanceAdjustmentsSponsorCreditDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsSponsorCreditDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsSponsorCreditDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'credit_id';
    yield serializers.serialize(
      object.creditId,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        FinanceAdjustmentsSponsorCreditDtoStatusEnum,
      ),
    );
    yield r'awarded_at';
    yield serializers.serialize(
      object.awardedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'applied_at';
    yield serializers.serialize(
      object.appliedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsSponsorCreditDto object, {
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
    required FinanceAdjustmentsSponsorCreditDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'credit_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.creditId = valueDes;
          break;
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsSponsorCreditDtoStatusEnum,
                    ),
                  )
                  as FinanceAdjustmentsSponsorCreditDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'awarded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.awardedAt = valueDes;
          break;
        case r'applied_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.appliedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsSponsorCreditDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsSponsorCreditDtoBuilder();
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

class FinanceAdjustmentsSponsorCreditDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'applied')
  static const FinanceAdjustmentsSponsorCreditDtoStatusEnum applied =
      _$financeAdjustmentsSponsorCreditDtoStatusEnum_applied;

  static Serializer<FinanceAdjustmentsSponsorCreditDtoStatusEnum>
  get serializer => _$financeAdjustmentsSponsorCreditDtoStatusEnumSerializer;

  const FinanceAdjustmentsSponsorCreditDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsSponsorCreditDtoStatusEnum> get values =>
      _$financeAdjustmentsSponsorCreditDtoStatusEnumValues;
  static FinanceAdjustmentsSponsorCreditDtoStatusEnum valueOf(String name) =>
      _$financeAdjustmentsSponsorCreditDtoStatusEnumValueOf(name);
}
