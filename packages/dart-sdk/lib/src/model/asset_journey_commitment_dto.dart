//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_commitment_dto.g.dart';

/// AssetJourneyCommitmentDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [lineRef]
/// * [orderRef] - Original purchase order reference
/// * [quantity] - Exact decimal quantity
/// * [unit]
/// * [amount] - Exact decimal amount
/// * [currency] - ISO-4217 currency
@BuiltValue()
abstract class AssetJourneyCommitmentDto
    implements
        Built<AssetJourneyCommitmentDto, AssetJourneyCommitmentDtoBuilder> {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'lineRef')
  String get lineRef;

  /// Original purchase order reference
  @BuiltValueField(wireName: r'orderRef')
  String get orderRef;

  /// Exact decimal quantity
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  /// Exact decimal amount
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// ISO-4217 currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  AssetJourneyCommitmentDto._();

  factory AssetJourneyCommitmentDto([
    void updates(AssetJourneyCommitmentDtoBuilder b),
  ]) = _$AssetJourneyCommitmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyCommitmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCommitmentDto> get serializer =>
      _$AssetJourneyCommitmentDtoSerializer();
}

class _$AssetJourneyCommitmentDtoSerializer
    implements PrimitiveSerializer<AssetJourneyCommitmentDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCommitmentDto,
    _$AssetJourneyCommitmentDto,
  ];

  @override
  final String wireName = r'AssetJourneyCommitmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCommitmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'lineRef';
    yield serializers.serialize(
      object.lineRef,
      specifiedType: const FullType(String),
    );
    yield r'orderRef';
    yield serializers.serialize(
      object.orderRef,
      specifiedType: const FullType(String),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyCommitmentDto object, {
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
    required AssetJourneyCommitmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'lineRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lineRef = valueDes;
          break;
        case r'orderRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.orderRef = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quantity = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyCommitmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCommitmentDtoBuilder();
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
