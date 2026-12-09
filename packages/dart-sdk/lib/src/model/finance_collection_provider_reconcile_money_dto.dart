//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_collection_provider_reconcile_money_dto.g.dart';

/// FinanceCollectionProviderReconcileMoneyDto
///
/// Properties:
/// * [amount] - Exact decimal string
/// * [currency] - ISO 4217 code of the intent
@BuiltValue()
abstract class FinanceCollectionProviderReconcileMoneyDto
    implements
        Built<
          FinanceCollectionProviderReconcileMoneyDto,
          FinanceCollectionProviderReconcileMoneyDtoBuilder
        > {
  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// ISO 4217 code of the intent
  @BuiltValueField(wireName: r'currency')
  String get currency;

  FinanceCollectionProviderReconcileMoneyDto._();

  factory FinanceCollectionProviderReconcileMoneyDto([
    void updates(FinanceCollectionProviderReconcileMoneyDtoBuilder b),
  ]) = _$FinanceCollectionProviderReconcileMoneyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCollectionProviderReconcileMoneyDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCollectionProviderReconcileMoneyDto>
  get serializer => _$FinanceCollectionProviderReconcileMoneyDtoSerializer();
}

class _$FinanceCollectionProviderReconcileMoneyDtoSerializer
    implements PrimitiveSerializer<FinanceCollectionProviderReconcileMoneyDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCollectionProviderReconcileMoneyDto,
    _$FinanceCollectionProviderReconcileMoneyDto,
  ];

  @override
  final String wireName = r'FinanceCollectionProviderReconcileMoneyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCollectionProviderReconcileMoneyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    FinanceCollectionProviderReconcileMoneyDto object, {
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
    required FinanceCollectionProviderReconcileMoneyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceCollectionProviderReconcileMoneyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCollectionProviderReconcileMoneyDtoBuilder();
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
