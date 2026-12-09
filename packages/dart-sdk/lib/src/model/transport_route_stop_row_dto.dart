//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_route_stop_row_dto.g.dart';

/// TransportRouteStopRowDto
///
/// Properties:
/// * [id]
/// * [routeId]
/// * [stopName]
/// * [stopOrder]
/// * [pickupTime]
/// * [dropoffTime]
/// * [locationDescription]
/// * [createdAt]
/// * [updatedAt]
/// * [tenantId]
@BuiltValue()
abstract class TransportRouteStopRowDto
    implements
        Built<TransportRouteStopRowDto, TransportRouteStopRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'route_id')
  String get routeId;

  @BuiltValueField(wireName: r'stop_name')
  String get stopName;

  @BuiltValueField(wireName: r'stop_order')
  num get stopOrder;

  @BuiltValueField(wireName: r'pickup_time')
  DateTime? get pickupTime;

  @BuiltValueField(wireName: r'dropoff_time')
  DateTime? get dropoffTime;

  @BuiltValueField(wireName: r'location_description')
  String? get locationDescription;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  TransportRouteStopRowDto._();

  factory TransportRouteStopRowDto([
    void updates(TransportRouteStopRowDtoBuilder b),
  ]) = _$TransportRouteStopRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportRouteStopRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportRouteStopRowDto> get serializer =>
      _$TransportRouteStopRowDtoSerializer();
}

class _$TransportRouteStopRowDtoSerializer
    implements PrimitiveSerializer<TransportRouteStopRowDto> {
  @override
  final Iterable<Type> types = const [
    TransportRouteStopRowDto,
    _$TransportRouteStopRowDto,
  ];

  @override
  final String wireName = r'TransportRouteStopRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportRouteStopRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'route_id';
    yield serializers.serialize(
      object.routeId,
      specifiedType: const FullType(String),
    );
    yield r'stop_name';
    yield serializers.serialize(
      object.stopName,
      specifiedType: const FullType(String),
    );
    yield r'stop_order';
    yield serializers.serialize(
      object.stopOrder,
      specifiedType: const FullType(num),
    );
    yield r'pickup_time';
    yield object.pickupTime == null
        ? null
        : serializers.serialize(
            object.pickupTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'dropoff_time';
    yield object.dropoffTime == null
        ? null
        : serializers.serialize(
            object.dropoffTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'location_description';
    yield object.locationDescription == null
        ? null
        : serializers.serialize(
            object.locationDescription,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'tenant_id';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportRouteStopRowDto object, {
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
    required TransportRouteStopRowDtoBuilder result,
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
        case r'route_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeId = valueDes;
          break;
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
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.pickupTime = valueDes;
          break;
        case r'dropoff_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dropoffTime = valueDes;
          break;
        case r'location_description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.locationDescription = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportRouteStopRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportRouteStopRowDtoBuilder();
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
