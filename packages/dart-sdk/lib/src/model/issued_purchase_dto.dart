//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/purchase_line_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issued_purchase_dto.g.dart';

/// IssuedPurchaseDto
///
/// Properties:
/// * [orderId]
/// * [number]
/// * [currency]
/// * [total]
/// * [lines]
@BuiltValue()
abstract class IssuedPurchaseDto
    implements Built<IssuedPurchaseDto, IssuedPurchaseDtoBuilder> {
  @BuiltValueField(wireName: r'order_id')
  String get orderId;

  @BuiltValueField(wireName: r'number')
  num get number;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'total')
  String get total;

  @BuiltValueField(wireName: r'lines')
  BuiltList<PurchaseLineViewDto> get lines;

  IssuedPurchaseDto._();

  factory IssuedPurchaseDto([void updates(IssuedPurchaseDtoBuilder b)]) =
      _$IssuedPurchaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssuedPurchaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssuedPurchaseDto> get serializer =>
      _$IssuedPurchaseDtoSerializer();
}

class _$IssuedPurchaseDtoSerializer
    implements PrimitiveSerializer<IssuedPurchaseDto> {
  @override
  final Iterable<Type> types = const [IssuedPurchaseDto, _$IssuedPurchaseDto];

  @override
  final String wireName = r'IssuedPurchaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssuedPurchaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'order_id';
    yield serializers.serialize(
      object.orderId,
      specifiedType: const FullType(String),
    );
    yield r'number';
    yield serializers.serialize(
      object.number,
      specifiedType: const FullType(num),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(String),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [FullType(PurchaseLineViewDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IssuedPurchaseDto object, {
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
    required IssuedPurchaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'order_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.orderId = valueDes;
          break;
        case r'number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.number = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.total = valueDes;
          break;
        case r'lines':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PurchaseLineViewDto)]),
          ) as BuiltList<PurchaseLineViewDto>;
          result.lines.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssuedPurchaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssuedPurchaseDtoBuilder();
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
