//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transport_route_stop_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transport_publication_dto.dart';
import 'package:brightpath_api/src/model/transport_roster_assignment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_route_detail_response_dto.g.dart';

/// TransportRouteDetailResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [routeName]
/// * [routeCode]
/// * [description]
/// * [vehicleRegistration]
/// * [driverName]
/// * [driverPhone]
/// * [capacity]
/// * [monthlyFee] - Exact decimal; never a JSON number
/// * [isActive]
/// * [createdAt]
/// * [updatedAt]
/// * [routeStops]
/// * [transportAssignments] - Present only for staff and only once a version is published. At most the first 100 rows, oldest first; GET /transport/assignments pages the whole roster.
/// * [publication]
@BuiltValue()
abstract class TransportRouteDetailResponseDto
    implements
        Built<
          TransportRouteDetailResponseDto,
          TransportRouteDetailResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'route_name')
  String get routeName;

  @BuiltValueField(wireName: r'route_code')
  String? get routeCode;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'vehicle_registration')
  String? get vehicleRegistration;

  @BuiltValueField(wireName: r'driver_name')
  String? get driverName;

  @BuiltValueField(wireName: r'driver_phone')
  String? get driverPhone;

  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  /// Exact decimal; never a JSON number
  @BuiltValueField(wireName: r'monthly_fee')
  String? get monthlyFee;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'route_stops')
  BuiltList<TransportRouteStopRowDto> get routeStops;

  /// Present only for staff and only once a version is published. At most the first 100 rows, oldest first; GET /transport/assignments pages the whole roster.
  @BuiltValueField(wireName: r'transport_assignments')
  BuiltList<TransportRosterAssignmentDto>? get transportAssignments;

  @BuiltValueField(wireName: r'publication')
  TransportPublicationDto get publication;

  TransportRouteDetailResponseDto._();

  factory TransportRouteDetailResponseDto([
    void updates(TransportRouteDetailResponseDtoBuilder b),
  ]) = _$TransportRouteDetailResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportRouteDetailResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportRouteDetailResponseDto> get serializer =>
      _$TransportRouteDetailResponseDtoSerializer();
}

class _$TransportRouteDetailResponseDtoSerializer
    implements PrimitiveSerializer<TransportRouteDetailResponseDto> {
  @override
  final Iterable<Type> types = const [
    TransportRouteDetailResponseDto,
    _$TransportRouteDetailResponseDto,
  ];

  @override
  final String wireName = r'TransportRouteDetailResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportRouteDetailResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'route_name';
    yield serializers.serialize(
      object.routeName,
      specifiedType: const FullType(String),
    );
    yield r'route_code';
    yield object.routeCode == null
        ? null
        : serializers.serialize(
            object.routeCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'vehicle_registration';
    yield object.vehicleRegistration == null
        ? null
        : serializers.serialize(
            object.vehicleRegistration,
            specifiedType: const FullType.nullable(String),
          );
    yield r'driver_name';
    yield object.driverName == null
        ? null
        : serializers.serialize(
            object.driverName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'driver_phone';
    yield object.driverPhone == null
        ? null
        : serializers.serialize(
            object.driverPhone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capacity';
    yield object.capacity == null
        ? null
        : serializers.serialize(
            object.capacity,
            specifiedType: const FullType.nullable(num),
          );
    yield r'monthly_fee';
    yield object.monthlyFee == null
        ? null
        : serializers.serialize(
            object.monthlyFee,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'route_stops';
    yield serializers.serialize(
      object.routeStops,
      specifiedType: const FullType(BuiltList, [
        FullType(TransportRouteStopRowDto),
      ]),
    );
    if (object.transportAssignments != null) {
      yield r'transport_assignments';
      yield serializers.serialize(
        object.transportAssignments,
        specifiedType: const FullType(BuiltList, [
          FullType(TransportRosterAssignmentDto),
        ]),
      );
    }
    yield r'publication';
    yield serializers.serialize(
      object.publication,
      specifiedType: const FullType(TransportPublicationDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportRouteDetailResponseDto object, {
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
    required TransportRouteDetailResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'route_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeName = valueDes;
          break;
        case r'route_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.routeCode = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'vehicle_registration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.vehicleRegistration = valueDes;
          break;
        case r'driver_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.driverName = valueDes;
          break;
        case r'driver_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.driverPhone = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        case r'monthly_fee':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.monthlyFee = valueDes;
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
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'route_stops':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TransportRouteStopRowDto),
                    ]),
                  )
                  as BuiltList<TransportRouteStopRowDto>;
          result.routeStops.replace(valueDes);
          break;
        case r'transport_assignments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TransportRosterAssignmentDto),
                    ]),
                  )
                  as BuiltList<TransportRosterAssignmentDto>;
          result.transportAssignments.replace(valueDes);
          break;
        case r'publication':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TransportPublicationDto),
                  )
                  as TransportPublicationDto;
          result.publication.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportRouteDetailResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportRouteDetailResponseDtoBuilder();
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
