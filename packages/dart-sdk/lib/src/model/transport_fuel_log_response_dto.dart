//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_fuel_log_response_dto.g.dart';

/// TransportFuelLogResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [vehicleId]
/// * [date]
/// * [liters] - Fuel volume, not a monetary value
/// * [cost] - Exact decimal fuel cost; never a JSON number
/// * [odometerReading]
/// * [fuelType]
/// * [station]
/// * [receiptNumber]
/// * [recordedBy]
/// * [notes]
/// * [createdAt]
@BuiltValue()
abstract class TransportFuelLogResponseDto
    implements
        Built<TransportFuelLogResponseDto, TransportFuelLogResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'vehicle_id')
  String get vehicleId;

  @BuiltValueField(wireName: r'date')
  DateTime get date;

  /// Fuel volume, not a monetary value
  @BuiltValueField(wireName: r'liters')
  num get liters;

  /// Exact decimal fuel cost; never a JSON number
  @BuiltValueField(wireName: r'cost')
  String get cost;

  @BuiltValueField(wireName: r'odometer_reading')
  num? get odometerReading;

  @BuiltValueField(wireName: r'fuel_type')
  String? get fuelType;

  @BuiltValueField(wireName: r'station')
  String? get station;

  @BuiltValueField(wireName: r'receipt_number')
  String? get receiptNumber;

  @BuiltValueField(wireName: r'recorded_by')
  String? get recordedBy;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TransportFuelLogResponseDto._();

  factory TransportFuelLogResponseDto([
    void updates(TransportFuelLogResponseDtoBuilder b),
  ]) = _$TransportFuelLogResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportFuelLogResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportFuelLogResponseDto> get serializer =>
      _$TransportFuelLogResponseDtoSerializer();
}

class _$TransportFuelLogResponseDtoSerializer
    implements PrimitiveSerializer<TransportFuelLogResponseDto> {
  @override
  final Iterable<Type> types = const [
    TransportFuelLogResponseDto,
    _$TransportFuelLogResponseDto,
  ];

  @override
  final String wireName = r'TransportFuelLogResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportFuelLogResponseDto object, {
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
    yield r'vehicle_id';
    yield serializers.serialize(
      object.vehicleId,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(DateTime),
    );
    yield r'liters';
    yield serializers.serialize(
      object.liters,
      specifiedType: const FullType(num),
    );
    yield r'cost';
    yield serializers.serialize(
      object.cost,
      specifiedType: const FullType(String),
    );
    yield r'odometer_reading';
    yield object.odometerReading == null
        ? null
        : serializers.serialize(
            object.odometerReading,
            specifiedType: const FullType.nullable(num),
          );
    yield r'fuel_type';
    yield object.fuelType == null
        ? null
        : serializers.serialize(
            object.fuelType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'station';
    yield object.station == null
        ? null
        : serializers.serialize(
            object.station,
            specifiedType: const FullType.nullable(String),
          );
    yield r'receipt_number';
    yield object.receiptNumber == null
        ? null
        : serializers.serialize(
            object.receiptNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_by';
    yield object.recordedBy == null
        ? null
        : serializers.serialize(
            object.recordedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportFuelLogResponseDto object, {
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
    required TransportFuelLogResponseDtoBuilder result,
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
        case r'vehicle_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vehicleId = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.date = valueDes;
          break;
        case r'liters':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.liters = valueDes;
          break;
        case r'cost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cost = valueDes;
          break;
        case r'odometer_reading':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.odometerReading = valueDes;
          break;
        case r'fuel_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fuelType = valueDes;
          break;
        case r'station':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.station = valueDes;
          break;
        case r'receipt_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.receiptNumber = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recordedBy = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportFuelLogResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportFuelLogResponseDtoBuilder();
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
