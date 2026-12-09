//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_allocation_view.g.dart';

/// RestrictedFundAllocationView
///
/// Properties:
/// * [id]
/// * [fundId]
/// * [correctsId] - The corrected allocation; null on an original allocation
/// * [currency]
/// * [amountMinor] - Signed minor units (BigInt) as an exact integer string
/// * [createdAt]
@BuiltValue()
abstract class RestrictedFundAllocationView
    implements
        Built<
          RestrictedFundAllocationView,
          RestrictedFundAllocationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'fund_id')
  String get fundId;

  /// The corrected allocation; null on an original allocation
  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Signed minor units (BigInt) as an exact integer string
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  RestrictedFundAllocationView._();

  factory RestrictedFundAllocationView([
    void updates(RestrictedFundAllocationViewBuilder b),
  ]) = _$RestrictedFundAllocationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundAllocationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundAllocationView> get serializer =>
      _$RestrictedFundAllocationViewSerializer();
}

class _$RestrictedFundAllocationViewSerializer
    implements PrimitiveSerializer<RestrictedFundAllocationView> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundAllocationView,
    _$RestrictedFundAllocationView,
  ];

  @override
  final String wireName = r'RestrictedFundAllocationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundAllocationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'fund_id';
    yield serializers.serialize(
      object.fundId,
      specifiedType: const FullType(String),
    );
    yield r'corrects_id';
    yield object.correctsId == null
        ? null
        : serializers.serialize(
            object.correctsId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundAllocationView object, {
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
    required RestrictedFundAllocationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'fund_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fundId = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsId = valueDes;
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
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountMinor = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestrictedFundAllocationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundAllocationViewBuilder();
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
