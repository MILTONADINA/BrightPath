//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_route_dto.g.dart';

/// CreateRouteDto
///
/// Properties:
/// * [routeName] - Route name
/// * [organizationId] - Organization ID
/// * [vehicleRegistration] - Vehicle registration for this route
/// * [isActive] - Whether route is active
/// * [description] - Route description
/// * [routeCode] - Route code
/// * [driverName] - Driver name
/// * [driverPhone] - Driver phone
/// * [capacity] - Capacity
/// * [monthlyFee] - Monthly fee
@BuiltValue()
abstract class CreateRouteDto
    implements Built<CreateRouteDto, CreateRouteDtoBuilder> {
  /// Route name
  @BuiltValueField(wireName: r'route_name')
  String get routeName;

  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Vehicle registration for this route
  @BuiltValueField(wireName: r'vehicle_registration')
  String? get vehicleRegistration;

  /// Whether route is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Route description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Route code
  @BuiltValueField(wireName: r'route_code')
  String? get routeCode;

  /// Driver name
  @BuiltValueField(wireName: r'driver_name')
  String? get driverName;

  /// Driver phone
  @BuiltValueField(wireName: r'driver_phone')
  String? get driverPhone;

  /// Capacity
  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  /// Monthly fee
  @BuiltValueField(wireName: r'monthly_fee')
  String? get monthlyFee;

  CreateRouteDto._();

  factory CreateRouteDto([void updates(CreateRouteDtoBuilder b)]) =
      _$CreateRouteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRouteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRouteDto> get serializer =>
      _$CreateRouteDtoSerializer();
}

class _$CreateRouteDtoSerializer
    implements PrimitiveSerializer<CreateRouteDto> {
  @override
  final Iterable<Type> types = const [CreateRouteDto, _$CreateRouteDto];

  @override
  final String wireName = r'CreateRouteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRouteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'route_name';
    yield serializers.serialize(
      object.routeName,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.vehicleRegistration != null) {
      yield r'vehicle_registration';
      yield serializers.serialize(
        object.vehicleRegistration,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.routeCode != null) {
      yield r'route_code';
      yield serializers.serialize(
        object.routeCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.driverName != null) {
      yield r'driver_name';
      yield serializers.serialize(
        object.driverName,
        specifiedType: const FullType(String),
      );
    }
    if (object.driverPhone != null) {
      yield r'driver_phone';
      yield serializers.serialize(
        object.driverPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType(num),
      );
    }
    if (object.monthlyFee != null) {
      yield r'monthly_fee';
      yield serializers.serialize(
        object.monthlyFee,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRouteDto object, {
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
    required CreateRouteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'route_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeName = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'vehicle_registration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vehicleRegistration = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'route_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeCode = valueDes;
          break;
        case r'driver_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.driverName = valueDes;
          break;
        case r'driver_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.driverPhone = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'monthly_fee':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.monthlyFee = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRouteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRouteDtoBuilder();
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
