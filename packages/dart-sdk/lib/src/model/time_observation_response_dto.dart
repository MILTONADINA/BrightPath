//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'time_observation_response_dto.g.dart';

/// TimeObservationResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [source_]
/// * [observedAt]
/// * [uncertaintySeconds] - Whole seconds of time uncertainty
/// * [state]
/// * [correctsId]
/// * [enteredBy]
/// * [replayed]
@BuiltValue()
abstract class TimeObservationResponseDto
    implements
        Built<TimeObservationResponseDto, TimeObservationResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'source')
  TimeObservationResponseDtoSource_Enum get source_;
  // enum source_Enum {  MANUAL,  QR,  CARD,  LOCATION,  BIOMETRIC,  };

  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  /// Whole seconds of time uncertainty
  @BuiltValueField(wireName: r'uncertainty_seconds')
  num get uncertaintySeconds;

  @BuiltValueField(wireName: r'state')
  TimeObservationResponseDtoStateEnum get state;
  // enum stateEnum {  ACCEPTED,  DISPUTED,  GAP,  };

  @BuiltValueField(wireName: r'corrects_id')
  JsonObject? get correctsId;

  @BuiltValueField(wireName: r'entered_by')
  String get enteredBy;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  TimeObservationResponseDto._();

  factory TimeObservationResponseDto([
    void updates(TimeObservationResponseDtoBuilder b),
  ]) = _$TimeObservationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimeObservationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimeObservationResponseDto> get serializer =>
      _$TimeObservationResponseDtoSerializer();
}

class _$TimeObservationResponseDtoSerializer
    implements PrimitiveSerializer<TimeObservationResponseDto> {
  @override
  final Iterable<Type> types = const [
    TimeObservationResponseDto,
    _$TimeObservationResponseDto,
  ];

  @override
  final String wireName = r'TimeObservationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimeObservationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(TimeObservationResponseDtoSource_Enum),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'uncertainty_seconds';
    yield serializers.serialize(
      object.uncertaintySeconds,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TimeObservationResponseDtoStateEnum),
    );
    if (object.correctsId != null) {
      yield r'corrects_id';
      yield serializers.serialize(
        object.correctsId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'entered_by';
    yield serializers.serialize(
      object.enteredBy,
      specifiedType: const FullType(String),
    );
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TimeObservationResponseDto object, {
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
    required TimeObservationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'source':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              TimeObservationResponseDtoSource_Enum,
            ),
          ) as TimeObservationResponseDtoSource_Enum;
          result.source_ = valueDes;
          break;
        case r'observed_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.observedAt = valueDes;
          break;
        case r'uncertainty_seconds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.uncertaintySeconds = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimeObservationResponseDtoStateEnum),
          ) as TimeObservationResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'corrects_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.correctsId = valueDes;
          break;
        case r'entered_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.enteredBy = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimeObservationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimeObservationResponseDtoBuilder();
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

class TimeObservationResponseDtoSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MANUAL')
  static const TimeObservationResponseDtoSource_Enum MANUAL =
      _$timeObservationResponseDtoSourceEnum_MANUAL;
  @BuiltValueEnumConst(wireName: r'QR')
  static const TimeObservationResponseDtoSource_Enum QR =
      _$timeObservationResponseDtoSourceEnum_QR;
  @BuiltValueEnumConst(wireName: r'CARD')
  static const TimeObservationResponseDtoSource_Enum CARD =
      _$timeObservationResponseDtoSourceEnum_CARD;
  @BuiltValueEnumConst(wireName: r'LOCATION')
  static const TimeObservationResponseDtoSource_Enum LOCATION =
      _$timeObservationResponseDtoSourceEnum_LOCATION;
  @BuiltValueEnumConst(wireName: r'BIOMETRIC')
  static const TimeObservationResponseDtoSource_Enum BIOMETRIC =
      _$timeObservationResponseDtoSourceEnum_BIOMETRIC;

  static Serializer<TimeObservationResponseDtoSource_Enum> get serializer =>
      _$timeObservationResponseDtoSourceEnumSerializer;

  const TimeObservationResponseDtoSource_Enum._(String name) : super(name);

  static BuiltSet<TimeObservationResponseDtoSource_Enum> get values =>
      _$timeObservationResponseDtoSourceEnumValues;
  static TimeObservationResponseDtoSource_Enum valueOf(String name) =>
      _$timeObservationResponseDtoSourceEnumValueOf(name);
}

class TimeObservationResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const TimeObservationResponseDtoStateEnum ACCEPTED =
      _$timeObservationResponseDtoStateEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DISPUTED')
  static const TimeObservationResponseDtoStateEnum DISPUTED =
      _$timeObservationResponseDtoStateEnum_DISPUTED;
  @BuiltValueEnumConst(wireName: r'GAP')
  static const TimeObservationResponseDtoStateEnum GAP =
      _$timeObservationResponseDtoStateEnum_GAP;

  static Serializer<TimeObservationResponseDtoStateEnum> get serializer =>
      _$timeObservationResponseDtoStateEnumSerializer;

  const TimeObservationResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<TimeObservationResponseDtoStateEnum> get values =>
      _$timeObservationResponseDtoStateEnumValues;
  static TimeObservationResponseDtoStateEnum valueOf(String name) =>
      _$timeObservationResponseDtoStateEnumValueOf(name);
}
