//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/stop_order_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reorder_stops_dto.g.dart';

/// ReorderStopsDto
///
/// Properties:
/// * [stops] - Array of stop order updates (1..100)
@BuiltValue()
abstract class ReorderStopsDto
    implements Built<ReorderStopsDto, ReorderStopsDtoBuilder> {
  /// Array of stop order updates (1..100)
  @BuiltValueField(wireName: r'stops')
  BuiltList<StopOrderItemDto> get stops;

  ReorderStopsDto._();

  factory ReorderStopsDto([void updates(ReorderStopsDtoBuilder b)]) =
      _$ReorderStopsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReorderStopsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReorderStopsDto> get serializer =>
      _$ReorderStopsDtoSerializer();
}

class _$ReorderStopsDtoSerializer
    implements PrimitiveSerializer<ReorderStopsDto> {
  @override
  final Iterable<Type> types = const [ReorderStopsDto, _$ReorderStopsDto];

  @override
  final String wireName = r'ReorderStopsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReorderStopsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'stops';
    yield serializers.serialize(
      object.stops,
      specifiedType: const FullType(BuiltList, [FullType(StopOrderItemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReorderStopsDto object, {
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
    required ReorderStopsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'stops':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StopOrderItemDto),
                    ]),
                  )
                  as BuiltList<StopOrderItemDto>;
          result.stops.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReorderStopsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReorderStopsDtoBuilder();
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
