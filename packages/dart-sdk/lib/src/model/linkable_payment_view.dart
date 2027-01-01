//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'linkable_payment_view.g.dart';

/// LinkablePaymentView
///
/// Properties:
/// * [financeSettlementId]
/// * [alumniId]
/// * [alumniName]
/// * [relationshipVersionId]
/// * [receiptNumber]
/// * [paymentDate]
/// * [amount] - Exact decimal from the ledger
/// * [currency]
@BuiltValue()
abstract class LinkablePaymentView
    implements Built<LinkablePaymentView, LinkablePaymentViewBuilder> {
  @BuiltValueField(wireName: r'finance_settlement_id')
  String get financeSettlementId;

  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'alumni_name')
  String? get alumniName;

  @BuiltValueField(wireName: r'relationship_version_id')
  String get relationshipVersionId;

  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  @BuiltValueField(wireName: r'payment_date')
  Date get paymentDate;

  /// Exact decimal from the ledger
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  LinkablePaymentView._();

  factory LinkablePaymentView([void updates(LinkablePaymentViewBuilder b)]) =
      _$LinkablePaymentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LinkablePaymentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LinkablePaymentView> get serializer =>
      _$LinkablePaymentViewSerializer();
}

class _$LinkablePaymentViewSerializer
    implements PrimitiveSerializer<LinkablePaymentView> {
  @override
  final Iterable<Type> types = const [
    LinkablePaymentView,
    _$LinkablePaymentView
  ];

  @override
  final String wireName = r'LinkablePaymentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LinkablePaymentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'finance_settlement_id';
    yield serializers.serialize(
      object.financeSettlementId,
      specifiedType: const FullType(String),
    );
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'alumni_name';
    yield object.alumniName == null
        ? null
        : serializers.serialize(
            object.alumniName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'relationship_version_id';
    yield serializers.serialize(
      object.relationshipVersionId,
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
      specifiedType: const FullType(Date),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LinkablePaymentView object, {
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
    required LinkablePaymentViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'finance_settlement_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.financeSettlementId = valueDes;
          break;
        case r'alumni_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.alumniId = valueDes;
          break;
        case r'alumni_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.alumniName = valueDes;
          break;
        case r'relationship_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.relationshipVersionId = valueDes;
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
            specifiedType: const FullType(Date),
          ) as Date;
          result.paymentDate = valueDes;
          break;
        case r'amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LinkablePaymentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LinkablePaymentViewBuilder();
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
