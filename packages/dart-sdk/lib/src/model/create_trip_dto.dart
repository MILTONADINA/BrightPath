//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_trip_dto.g.dart';

/// CreateTripDto
///
/// Properties:
/// * [intentId] - Client-generated id of this create. A replay with the same id returns the committed trip; the same id with a different payload is a 409 TRANSPORT.INTENT.CONFLICT.
/// * [vehicleId]
/// * [routeId]
/// * [driverId]
/// * [tripDate]
/// * [departureTime]
/// * [arrivalTime]
/// * [purpose]
/// * [status]
/// * [passengers]
/// * [notes]
@BuiltValue()
abstract class CreateTripDto
    implements Built<CreateTripDto, CreateTripDtoBuilder> {
  /// Client-generated id of this create. A replay with the same id returns the committed trip; the same id with a different payload is a 409 TRANSPORT.INTENT.CONFLICT.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'vehicle_id')
  String get vehicleId;

  @BuiltValueField(wireName: r'route_id')
  String? get routeId;

  @BuiltValueField(wireName: r'driver_id')
  String? get driverId;

  @BuiltValueField(wireName: r'trip_date')
  String get tripDate;

  @BuiltValueField(wireName: r'departure_time')
  String? get departureTime;

  @BuiltValueField(wireName: r'arrival_time')
  String? get arrivalTime;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'status')
  CreateTripDtoStatusEnum? get status;
  // enum statusEnum {  scheduled,  in_progress,  completed,  cancelled,  };

  @BuiltValueField(wireName: r'passengers')
  int? get passengers;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateTripDto._();

  factory CreateTripDto([void updates(CreateTripDtoBuilder b)]) =
      _$CreateTripDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTripDtoBuilder b) =>
      b..status = CreateTripDtoStatusEnum.valueOf('scheduled');

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTripDto> get serializer =>
      _$CreateTripDtoSerializer();
}

class _$CreateTripDtoSerializer implements PrimitiveSerializer<CreateTripDto> {
  @override
  final Iterable<Type> types = const [CreateTripDto, _$CreateTripDto];

  @override
  final String wireName = r'CreateTripDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTripDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'vehicle_id';
    yield serializers.serialize(
      object.vehicleId,
      specifiedType: const FullType(String),
    );
    if (object.routeId != null) {
      yield r'route_id';
      yield serializers.serialize(
        object.routeId,
        specifiedType: const FullType(String),
      );
    }
    if (object.driverId != null) {
      yield r'driver_id';
      yield serializers.serialize(
        object.driverId,
        specifiedType: const FullType(String),
      );
    }
    yield r'trip_date';
    yield serializers.serialize(
      object.tripDate,
      specifiedType: const FullType(String),
    );
    if (object.departureTime != null) {
      yield r'departure_time';
      yield serializers.serialize(
        object.departureTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.arrivalTime != null) {
      yield r'arrival_time';
      yield serializers.serialize(
        object.arrivalTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreateTripDtoStatusEnum),
      );
    }
    if (object.passengers != null) {
      yield r'passengers';
      yield serializers.serialize(
        object.passengers,
        specifiedType: const FullType(int),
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
    CreateTripDto object, {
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
    required CreateTripDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'route_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeId = valueDes;
          break;
        case r'driver_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.driverId = valueDes;
          break;
        case r'trip_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tripDate = valueDes;
          break;
        case r'departure_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departureTime = valueDes;
          break;
        case r'arrival_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.arrivalTime = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreateTripDtoStatusEnum),
                  )
                  as CreateTripDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'passengers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.passengers = valueDes;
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
  CreateTripDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTripDtoBuilder();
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

class CreateTripDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const CreateTripDtoStatusEnum scheduled =
      _$createTripDtoStatusEnum_scheduled;
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const CreateTripDtoStatusEnum inProgress =
      _$createTripDtoStatusEnum_inProgress;
  @BuiltValueEnumConst(wireName: r'completed')
  static const CreateTripDtoStatusEnum completed =
      _$createTripDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const CreateTripDtoStatusEnum cancelled =
      _$createTripDtoStatusEnum_cancelled;

  static Serializer<CreateTripDtoStatusEnum> get serializer =>
      _$createTripDtoStatusEnumSerializer;

  const CreateTripDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateTripDtoStatusEnum> get values =>
      _$createTripDtoStatusEnumValues;
  static CreateTripDtoStatusEnum valueOf(String name) =>
      _$createTripDtoStatusEnumValueOf(name);
}
