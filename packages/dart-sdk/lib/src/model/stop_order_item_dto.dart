//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'stop_order_item_dto.g.dart';

/// StopOrderItemDto
///
/// Properties:
/// * [stopId] - Stop ID
/// * [order] - New order
@BuiltValue()
abstract class StopOrderItemDto
    implements Built<StopOrderItemDto, StopOrderItemDtoBuilder> {
  /// Stop ID
  @BuiltValueField(wireName: r'stopId')
  String get stopId;

  /// New order
  @BuiltValueField(wireName: r'order')
  int get order;

  StopOrderItemDto._();

  factory StopOrderItemDto([void updates(StopOrderItemDtoBuilder b)]) =
      _$StopOrderItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StopOrderItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StopOrderItemDto> get serializer =>
      _$StopOrderItemDtoSerializer();
}

class _$StopOrderItemDtoSerializer
    implements PrimitiveSerializer<StopOrderItemDto> {
  @override
  final Iterable<Type> types = const [StopOrderItemDto, _$StopOrderItemDto];

  @override
  final String wireName = r'StopOrderItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StopOrderItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'stopId';
    yield serializers.serialize(
      object.stopId,
      specifiedType: const FullType(String),
    );
    yield r'order';
    yield serializers.serialize(
      object.order,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StopOrderItemDto object, {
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
    required StopOrderItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'stopId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stopId = valueDes;
          break;
        case r'order':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.order = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StopOrderItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StopOrderItemDtoBuilder();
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
