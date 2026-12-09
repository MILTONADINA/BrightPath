//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_stats_response_dto.g.dart';

/// TransportStatsResponseDto
///
/// Properties:
/// * [totalVehicles]
/// * [activeVehicles]
/// * [totalDrivers]
/// * [activeDrivers]
/// * [totalRoutes]
/// * [activeRoutes]
/// * [studentsUsingTransport]
/// * [totalStops]
/// * [totalStudents]
/// * [monthlyRevenue] - Exact monthly transport revenue; never a JSON number
/// * [currency]
@BuiltValue()
abstract class TransportStatsResponseDto
    implements
        Built<TransportStatsResponseDto, TransportStatsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'totalVehicles')
  num get totalVehicles;

  @BuiltValueField(wireName: r'activeVehicles')
  num get activeVehicles;

  @BuiltValueField(wireName: r'totalDrivers')
  num get totalDrivers;

  @BuiltValueField(wireName: r'activeDrivers')
  num get activeDrivers;

  @BuiltValueField(wireName: r'totalRoutes')
  num get totalRoutes;

  @BuiltValueField(wireName: r'activeRoutes')
  num get activeRoutes;

  @BuiltValueField(wireName: r'studentsUsingTransport')
  num get studentsUsingTransport;

  @BuiltValueField(wireName: r'totalStops')
  num get totalStops;

  @BuiltValueField(wireName: r'totalStudents')
  num get totalStudents;

  /// Exact monthly transport revenue; never a JSON number
  @BuiltValueField(wireName: r'monthlyRevenue')
  String get monthlyRevenue;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  TransportStatsResponseDto._();

  factory TransportStatsResponseDto([
    void updates(TransportStatsResponseDtoBuilder b),
  ]) = _$TransportStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportStatsResponseDto> get serializer =>
      _$TransportStatsResponseDtoSerializer();
}

class _$TransportStatsResponseDtoSerializer
    implements PrimitiveSerializer<TransportStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    TransportStatsResponseDto,
    _$TransportStatsResponseDto,
  ];

  @override
  final String wireName = r'TransportStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalVehicles';
    yield serializers.serialize(
      object.totalVehicles,
      specifiedType: const FullType(num),
    );
    yield r'activeVehicles';
    yield serializers.serialize(
      object.activeVehicles,
      specifiedType: const FullType(num),
    );
    yield r'totalDrivers';
    yield serializers.serialize(
      object.totalDrivers,
      specifiedType: const FullType(num),
    );
    yield r'activeDrivers';
    yield serializers.serialize(
      object.activeDrivers,
      specifiedType: const FullType(num),
    );
    yield r'totalRoutes';
    yield serializers.serialize(
      object.totalRoutes,
      specifiedType: const FullType(num),
    );
    yield r'activeRoutes';
    yield serializers.serialize(
      object.activeRoutes,
      specifiedType: const FullType(num),
    );
    yield r'studentsUsingTransport';
    yield serializers.serialize(
      object.studentsUsingTransport,
      specifiedType: const FullType(num),
    );
    yield r'totalStops';
    yield serializers.serialize(
      object.totalStops,
      specifiedType: const FullType(num),
    );
    yield r'totalStudents';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'monthlyRevenue';
    yield serializers.serialize(
      object.monthlyRevenue,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportStatsResponseDto object, {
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
    required TransportStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalVehicles':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalVehicles = valueDes;
          break;
        case r'activeVehicles':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeVehicles = valueDes;
          break;
        case r'totalDrivers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalDrivers = valueDes;
          break;
        case r'activeDrivers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeDrivers = valueDes;
          break;
        case r'totalRoutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalRoutes = valueDes;
          break;
        case r'activeRoutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeRoutes = valueDes;
          break;
        case r'studentsUsingTransport':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.studentsUsingTransport = valueDes;
          break;
        case r'totalStops':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStops = valueDes;
          break;
        case r'totalStudents':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudents = valueDes;
          break;
        case r'monthlyRevenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.monthlyRevenue = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportStatsResponseDtoBuilder();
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
