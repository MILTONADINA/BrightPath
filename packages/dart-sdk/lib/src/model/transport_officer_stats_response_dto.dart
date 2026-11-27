//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_officer_stats_response_dto.g.dart';

/// TransportOfficerStatsResponseDto
///
/// Properties:
/// * [totalVehicles]
/// * [activeRoutes]
/// * [todayTrips] - Trips scheduled for the tenant-local current day
/// * [needsService] - Vehicles whose next service is due on or before today
@BuiltValue()
abstract class TransportOfficerStatsResponseDto
    implements
        Built<
          TransportOfficerStatsResponseDto,
          TransportOfficerStatsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'totalVehicles')
  num get totalVehicles;

  @BuiltValueField(wireName: r'activeRoutes')
  num get activeRoutes;

  /// Trips scheduled for the tenant-local current day
  @BuiltValueField(wireName: r'todayTrips')
  num get todayTrips;

  /// Vehicles whose next service is due on or before today
  @BuiltValueField(wireName: r'needsService')
  num get needsService;

  TransportOfficerStatsResponseDto._();

  factory TransportOfficerStatsResponseDto([
    void updates(TransportOfficerStatsResponseDtoBuilder b),
  ]) = _$TransportOfficerStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportOfficerStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportOfficerStatsResponseDto> get serializer =>
      _$TransportOfficerStatsResponseDtoSerializer();
}

class _$TransportOfficerStatsResponseDtoSerializer
    implements PrimitiveSerializer<TransportOfficerStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    TransportOfficerStatsResponseDto,
    _$TransportOfficerStatsResponseDto,
  ];

  @override
  final String wireName = r'TransportOfficerStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportOfficerStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalVehicles';
    yield serializers.serialize(
      object.totalVehicles,
      specifiedType: const FullType(num),
    );
    yield r'activeRoutes';
    yield serializers.serialize(
      object.activeRoutes,
      specifiedType: const FullType(num),
    );
    yield r'todayTrips';
    yield serializers.serialize(
      object.todayTrips,
      specifiedType: const FullType(num),
    );
    yield r'needsService';
    yield serializers.serialize(
      object.needsService,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportOfficerStatsResponseDto object, {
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
    required TransportOfficerStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalVehicles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalVehicles = valueDes;
          break;
        case r'activeRoutes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.activeRoutes = valueDes;
          break;
        case r'todayTrips':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.todayTrips = valueDes;
          break;
        case r'needsService':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.needsService = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportOfficerStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportOfficerStatsResponseDtoBuilder();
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
