//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_settlement_option_view.g.dart';

/// RestrictedFundSettlementOptionView
///
/// Properties:
/// * [settlementId]
/// * [contributionFamilyId]
/// * [receiptNumber]
/// * [paymentDate]
/// * [currency]
/// * [settledMinor] - Minor units; null when blocked
/// * [remainingMinor] - Unallocated minor units; null when blocked
/// * [blocked] - Why it cannot be allocated; null when it can
@BuiltValue()
abstract class RestrictedFundSettlementOptionView
    implements
        Built<RestrictedFundSettlementOptionView,
            RestrictedFundSettlementOptionViewBuilder> {
  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  @BuiltValueField(wireName: r'contribution_family_id')
  String get contributionFamilyId;

  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  @BuiltValueField(wireName: r'payment_date')
  String get paymentDate;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Minor units; null when blocked
  @BuiltValueField(wireName: r'settled_minor')
  String? get settledMinor;

  /// Unallocated minor units; null when blocked
  @BuiltValueField(wireName: r'remaining_minor')
  String? get remainingMinor;

  /// Why it cannot be allocated; null when it can
  @BuiltValueField(wireName: r'blocked')
  String? get blocked;

  RestrictedFundSettlementOptionView._();

  factory RestrictedFundSettlementOptionView(
          [void updates(RestrictedFundSettlementOptionViewBuilder b)]) =
      _$RestrictedFundSettlementOptionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundSettlementOptionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundSettlementOptionView> get serializer =>
      _$RestrictedFundSettlementOptionViewSerializer();
}

class _$RestrictedFundSettlementOptionViewSerializer
    implements PrimitiveSerializer<RestrictedFundSettlementOptionView> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundSettlementOptionView,
    _$RestrictedFundSettlementOptionView
  ];

  @override
  final String wireName = r'RestrictedFundSettlementOptionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundSettlementOptionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'contribution_family_id';
    yield serializers.serialize(
      object.contributionFamilyId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_number';
    yield serializers.serialize(
      object.receiptNumber,
      specifiedType: const FullType(String),
    );
    yield r'payment_date';
    yield serializers.serialize(
      object.paymentDate,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'settled_minor';
    yield object.settledMinor == null
        ? null
        : serializers.serialize(
            object.settledMinor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'remaining_minor';
    yield object.remainingMinor == null
        ? null
        : serializers.serialize(
            object.remainingMinor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'blocked';
    yield object.blocked == null
        ? null
        : serializers.serialize(
            object.blocked,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundSettlementOptionView object, {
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
    required RestrictedFundSettlementOptionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'settlement_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.settlementId = valueDes;
          break;
        case r'contribution_family_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contributionFamilyId = valueDes;
          break;
        case r'receipt_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptNumber = valueDes;
          break;
        case r'payment_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.paymentDate = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'settled_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.settledMinor = valueDes;
          break;
        case r'remaining_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.remainingMinor = valueDes;
          break;
        case r'blocked':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.blocked = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestrictedFundSettlementOptionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundSettlementOptionViewBuilder();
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
