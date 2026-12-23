//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_order_line_dto.g.dart';

/// GovernedOrderLineDto
///
/// Properties:
/// * [description]
/// * [quantity] - Whole number as text
/// * [unitPrice] - Exact decimal text, at most two decimals
@BuiltValue()
abstract class GovernedOrderLineDto
    implements Built<GovernedOrderLineDto, GovernedOrderLineDtoBuilder> {
  @BuiltValueField(wireName: r'description')
  String get description;

  /// Whole number as text
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  /// Exact decimal text, at most two decimals
  @BuiltValueField(wireName: r'unit_price')
  String get unitPrice;

  GovernedOrderLineDto._();

  factory GovernedOrderLineDto([void updates(GovernedOrderLineDtoBuilder b)]) =
      _$GovernedOrderLineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedOrderLineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedOrderLineDto> get serializer =>
      _$GovernedOrderLineDtoSerializer();
}

class _$GovernedOrderLineDtoSerializer
    implements PrimitiveSerializer<GovernedOrderLineDto> {
  @override
  final Iterable<Type> types = const [
    GovernedOrderLineDto,
    _$GovernedOrderLineDto
  ];

  @override
  final String wireName = r'GovernedOrderLineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedOrderLineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit_price';
    yield serializers.serialize(
      object.unitPrice,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedOrderLineDto object, {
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
    required GovernedOrderLineDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'quantity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.quantity = valueDes;
          break;
        case r'unit_price':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unitPrice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernedOrderLineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedOrderLineDtoBuilder();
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
