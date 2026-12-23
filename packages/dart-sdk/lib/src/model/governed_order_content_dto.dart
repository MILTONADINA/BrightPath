//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/governed_order_line_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_order_content_dto.g.dart';

/// GovernedOrderContentDto
///
/// Properties:
/// * [poNumber]
/// * [supplierId]
/// * [orderDate]
/// * [expectedDelivery]
/// * [lines]
@BuiltValue()
abstract class GovernedOrderContentDto
    implements Built<GovernedOrderContentDto, GovernedOrderContentDtoBuilder> {
  @BuiltValueField(wireName: r'po_number')
  String get poNumber;

  @BuiltValueField(wireName: r'supplier_id')
  String get supplierId;

  @BuiltValueField(wireName: r'order_date')
  Date get orderDate;

  @BuiltValueField(wireName: r'expected_delivery')
  Date? get expectedDelivery;

  @BuiltValueField(wireName: r'lines')
  BuiltList<GovernedOrderLineDto> get lines;

  GovernedOrderContentDto._();

  factory GovernedOrderContentDto(
          [void updates(GovernedOrderContentDtoBuilder b)]) =
      _$GovernedOrderContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedOrderContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedOrderContentDto> get serializer =>
      _$GovernedOrderContentDtoSerializer();
}

class _$GovernedOrderContentDtoSerializer
    implements PrimitiveSerializer<GovernedOrderContentDto> {
  @override
  final Iterable<Type> types = const [
    GovernedOrderContentDto,
    _$GovernedOrderContentDto
  ];

  @override
  final String wireName = r'GovernedOrderContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedOrderContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'po_number';
    yield serializers.serialize(
      object.poNumber,
      specifiedType: const FullType(String),
    );
    yield r'supplier_id';
    yield serializers.serialize(
      object.supplierId,
      specifiedType: const FullType(String),
    );
    yield r'order_date';
    yield serializers.serialize(
      object.orderDate,
      specifiedType: const FullType(Date),
    );
    if (object.expectedDelivery != null) {
      yield r'expected_delivery';
      yield serializers.serialize(
        object.expectedDelivery,
        specifiedType: const FullType(Date),
      );
    }
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType:
          const FullType(BuiltList, [FullType(GovernedOrderLineDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedOrderContentDto object, {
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
    required GovernedOrderContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'po_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.poNumber = valueDes;
          break;
        case r'supplier_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supplierId = valueDes;
          break;
        case r'order_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.orderDate = valueDes;
          break;
        case r'expected_delivery':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.expectedDelivery = valueDes;
          break;
        case r'lines':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GovernedOrderLineDto)]),
          ) as BuiltList<GovernedOrderLineDto>;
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
  GovernedOrderContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedOrderContentDtoBuilder();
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
