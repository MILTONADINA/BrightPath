//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_trip_dto.g.dart';

/// UpdateTripDto
///
/// Properties:
/// * [status]
/// * [routeId]
/// * [driverId]
/// * [tripDate]
/// * [departureTime]
/// * [arrivalTime]
/// * [purpose]
/// * [passengers]
/// * [notes]
@BuiltValue()
abstract class UpdateTripDto
    implements Built<UpdateTripDto, UpdateTripDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  UpdateTripDtoStatusEnum? get status;
  // enum statusEnum {  scheduled,  in_progress,  completed,  cancelled,  };

  @BuiltValueField(wireName: r'route_id')
  String? get routeId;

  @BuiltValueField(wireName: r'driver_id')
  String? get driverId;

  @BuiltValueField(wireName: r'trip_date')
  String? get tripDate;

  @BuiltValueField(wireName: r'departure_time')
  String? get departureTime;

  @BuiltValueField(wireName: r'arrival_time')
  String? get arrivalTime;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'passengers')
  num? get passengers;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateTripDto._();

  factory UpdateTripDto([void updates(UpdateTripDtoBuilder b)]) =
      _$UpdateTripDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTripDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTripDto> get serializer =>
      _$UpdateTripDtoSerializer();
}

class _$UpdateTripDtoSerializer implements PrimitiveSerializer<UpdateTripDto> {
  @override
  final Iterable<Type> types = const [UpdateTripDto, _$UpdateTripDto];

  @override
  final String wireName = r'UpdateTripDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTripDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateTripDtoStatusEnum),
      );
    }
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
    if (object.tripDate != null) {
      yield r'trip_date';
      yield serializers.serialize(
        object.tripDate,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.passengers != null) {
      yield r'passengers';
      yield serializers.serialize(
        object.passengers,
        specifiedType: const FullType(num),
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
    UpdateTripDto object, {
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
    required UpdateTripDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdateTripDtoStatusEnum),
                  )
                  as UpdateTripDtoStatusEnum;
          result.status = valueDes;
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
        case r'passengers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
  UpdateTripDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTripDtoBuilder();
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

class UpdateTripDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const UpdateTripDtoStatusEnum scheduled =
      _$updateTripDtoStatusEnum_scheduled;
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const UpdateTripDtoStatusEnum inProgress =
      _$updateTripDtoStatusEnum_inProgress;
  @BuiltValueEnumConst(wireName: r'completed')
  static const UpdateTripDtoStatusEnum completed =
      _$updateTripDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const UpdateTripDtoStatusEnum cancelled =
      _$updateTripDtoStatusEnum_cancelled;

  static Serializer<UpdateTripDtoStatusEnum> get serializer =>
      _$updateTripDtoStatusEnumSerializer;

  const UpdateTripDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateTripDtoStatusEnum> get values =>
      _$updateTripDtoStatusEnumValues;
  static UpdateTripDtoStatusEnum valueOf(String name) =>
      _$updateTripDtoStatusEnumValueOf(name);
}
