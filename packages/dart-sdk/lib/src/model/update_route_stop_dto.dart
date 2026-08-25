//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_route_stop_dto.g.dart';

/// UpdateRouteStopDto
///
/// Properties:
/// * [stopName] - Stop name
/// * [stopOrder] - Stop order
/// * [pickupTime] - Pickup time (HH:mm or HH:mm:ss)
/// * [dropoffTime] - Dropoff time (HH:mm or HH:mm:ss)
/// * [locationDescription] - Location description
@BuiltValue()
abstract class UpdateRouteStopDto
    implements Built<UpdateRouteStopDto, UpdateRouteStopDtoBuilder> {
  /// Stop name
  @BuiltValueField(wireName: r'stop_name')
  String? get stopName;

  /// Stop order
  @BuiltValueField(wireName: r'stop_order')
  num? get stopOrder;

  /// Pickup time (HH:mm or HH:mm:ss)
  @BuiltValueField(wireName: r'pickup_time')
  String? get pickupTime;

  /// Dropoff time (HH:mm or HH:mm:ss)
  @BuiltValueField(wireName: r'dropoff_time')
  String? get dropoffTime;

  /// Location description
  @BuiltValueField(wireName: r'location_description')
  String? get locationDescription;

  UpdateRouteStopDto._();

  factory UpdateRouteStopDto([void updates(UpdateRouteStopDtoBuilder b)]) =
      _$UpdateRouteStopDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateRouteStopDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateRouteStopDto> get serializer =>
      _$UpdateRouteStopDtoSerializer();
}

class _$UpdateRouteStopDtoSerializer
    implements PrimitiveSerializer<UpdateRouteStopDto> {
  @override
  final Iterable<Type> types = const [UpdateRouteStopDto, _$UpdateRouteStopDto];

  @override
  final String wireName = r'UpdateRouteStopDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateRouteStopDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.stopName != null) {
      yield r'stop_name';
      yield serializers.serialize(
        object.stopName,
        specifiedType: const FullType(String),
      );
    }
    if (object.stopOrder != null) {
      yield r'stop_order';
      yield serializers.serialize(
        object.stopOrder,
        specifiedType: const FullType(num),
      );
    }
    if (object.pickupTime != null) {
      yield r'pickup_time';
      yield serializers.serialize(
        object.pickupTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.dropoffTime != null) {
      yield r'dropoff_time';
      yield serializers.serialize(
        object.dropoffTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.locationDescription != null) {
      yield r'location_description';
      yield serializers.serialize(
        object.locationDescription,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateRouteStopDto object, {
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
    required UpdateRouteStopDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'stop_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stopName = valueDes;
          break;
        case r'stop_order':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.stopOrder = valueDes;
          break;
        case r'pickup_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.pickupTime = valueDes;
          break;
        case r'dropoff_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dropoffTime = valueDes;
          break;
        case r'location_description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locationDescription = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateRouteStopDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateRouteStopDtoBuilder();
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
