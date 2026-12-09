//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_network_metrics_response_dto.g.dart';

/// OwnerNetworkMetricsResponseDto
///
/// Properties:
/// * [attendanceRate] - Dimensionless whole-percent attendance rate
/// * [collectionRate] - Dimensionless whole-percent collection rate
/// * [totalRevenue]
/// * [totalInvoiced]
/// * [currency]
@BuiltValue()
abstract class OwnerNetworkMetricsResponseDto
    implements
        Built<
          OwnerNetworkMetricsResponseDto,
          OwnerNetworkMetricsResponseDtoBuilder
        > {
  /// Dimensionless whole-percent attendance rate
  @BuiltValueField(wireName: r'attendance_rate')
  num get attendanceRate;

  /// Dimensionless whole-percent collection rate
  @BuiltValueField(wireName: r'collection_rate')
  num get collectionRate;

  @BuiltValueField(wireName: r'total_revenue')
  String get totalRevenue;

  @BuiltValueField(wireName: r'total_invoiced')
  String get totalInvoiced;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  OwnerNetworkMetricsResponseDto._();

  factory OwnerNetworkMetricsResponseDto([
    void updates(OwnerNetworkMetricsResponseDtoBuilder b),
  ]) = _$OwnerNetworkMetricsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerNetworkMetricsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerNetworkMetricsResponseDto> get serializer =>
      _$OwnerNetworkMetricsResponseDtoSerializer();
}

class _$OwnerNetworkMetricsResponseDtoSerializer
    implements PrimitiveSerializer<OwnerNetworkMetricsResponseDto> {
  @override
  final Iterable<Type> types = const [
    OwnerNetworkMetricsResponseDto,
    _$OwnerNetworkMetricsResponseDto,
  ];

  @override
  final String wireName = r'OwnerNetworkMetricsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerNetworkMetricsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attendance_rate';
    yield serializers.serialize(
      object.attendanceRate,
      specifiedType: const FullType(num),
    );
    yield r'collection_rate';
    yield serializers.serialize(
      object.collectionRate,
      specifiedType: const FullType(num),
    );
    yield r'total_revenue';
    yield serializers.serialize(
      object.totalRevenue,
      specifiedType: const FullType(String),
    );
    yield r'total_invoiced';
    yield serializers.serialize(
      object.totalInvoiced,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerNetworkMetricsResponseDto object, {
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
    required OwnerNetworkMetricsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attendance_rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attendanceRate = valueDes;
          break;
        case r'collection_rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.collectionRate = valueDes;
          break;
        case r'total_revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalRevenue = valueDes;
          break;
        case r'total_invoiced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalInvoiced = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  OwnerNetworkMetricsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerNetworkMetricsResponseDtoBuilder();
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
