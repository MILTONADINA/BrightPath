//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_fuel_log_dto.g.dart';

/// CreateFuelLogDto
///
/// Properties:
/// * [vehicleId]
/// * [date]
/// * [liters]
/// * [cost]
/// * [odometerReading]
/// * [fuelType]
/// * [station]
/// * [receiptNumber]
/// * [notes]
@BuiltValue()
abstract class CreateFuelLogDto
    implements Built<CreateFuelLogDto, CreateFuelLogDtoBuilder> {
  @BuiltValueField(wireName: r'vehicle_id')
  String get vehicleId;

  @BuiltValueField(wireName: r'date')
  String get date;

  @BuiltValueField(wireName: r'liters')
  num get liters;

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

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateFuelLogDto._();

  factory CreateFuelLogDto([void updates(CreateFuelLogDtoBuilder b)]) =
      _$CreateFuelLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateFuelLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateFuelLogDto> get serializer =>
      _$CreateFuelLogDtoSerializer();
}

class _$CreateFuelLogDtoSerializer
    implements PrimitiveSerializer<CreateFuelLogDto> {
  @override
  final Iterable<Type> types = const [CreateFuelLogDto, _$CreateFuelLogDto];

  @override
  final String wireName = r'CreateFuelLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateFuelLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'vehicle_id';
    yield serializers.serialize(
      object.vehicleId,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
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
    if (object.odometerReading != null) {
      yield r'odometer_reading';
      yield serializers.serialize(
        object.odometerReading,
        specifiedType: const FullType(num),
      );
    }
    if (object.fuelType != null) {
      yield r'fuel_type';
      yield serializers.serialize(
        object.fuelType,
        specifiedType: const FullType(String),
      );
    }
    if (object.station != null) {
      yield r'station';
      yield serializers.serialize(
        object.station,
        specifiedType: const FullType(String),
      );
    }
    if (object.receiptNumber != null) {
      yield r'receipt_number';
      yield serializers.serialize(
        object.receiptNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateFuelLogDto object, {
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
    required CreateFuelLogDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.odometerReading = valueDes;
          break;
        case r'fuel_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fuelType = valueDes;
          break;
        case r'station':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.station = valueDes;
          break;
        case r'receipt_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptNumber = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateFuelLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateFuelLogDtoBuilder();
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
