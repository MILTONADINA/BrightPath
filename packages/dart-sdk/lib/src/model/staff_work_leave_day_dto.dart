//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_work_leave_time_observation_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_day_dto.g.dart';

/// StaffWorkLeaveDayDto
///
/// Properties:
/// * [date]
/// * [scheduled]
/// * [state]
/// * [observations]
@BuiltValue()
abstract class StaffWorkLeaveDayDto
    implements Built<StaffWorkLeaveDayDto, StaffWorkLeaveDayDtoBuilder> {
  @BuiltValueField(wireName: r'date')
  Date get date;

  @BuiltValueField(wireName: r'scheduled')
  bool get scheduled;

  @BuiltValueField(wireName: r'state')
  StaffWorkLeaveDayDtoStateEnum get state;
  // enum stateEnum {  NOT_SCHEDULED,  OBSERVED,  DISPUTED,  LEAVE,  TIME_EVIDENCE_UNRESOLVED,  };

  @BuiltValueField(wireName: r'observations')
  BuiltList<StaffWorkLeaveTimeObservationResponseDto> get observations;

  StaffWorkLeaveDayDto._();

  factory StaffWorkLeaveDayDto([void updates(StaffWorkLeaveDayDtoBuilder b)]) =
      _$StaffWorkLeaveDayDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveDayDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveDayDto> get serializer =>
      _$StaffWorkLeaveDayDtoSerializer();
}

class _$StaffWorkLeaveDayDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveDayDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveDayDto,
    _$StaffWorkLeaveDayDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveDayDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveDayDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(Date),
    );
    yield r'scheduled';
    yield serializers.serialize(
      object.scheduled,
      specifiedType: const FullType(bool),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(StaffWorkLeaveDayDtoStateEnum),
    );
    yield r'observations';
    yield serializers.serialize(
      object.observations,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffWorkLeaveTimeObservationResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveDayDto object, {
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
    required StaffWorkLeaveDayDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.date = valueDes;
          break;
        case r'scheduled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.scheduled = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffWorkLeaveDayDtoStateEnum,
                    ),
                  )
                  as StaffWorkLeaveDayDtoStateEnum;
          result.state = valueDes;
          break;
        case r'observations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveTimeObservationResponseDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveTimeObservationResponseDto>;
          result.observations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveDayDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveDayDtoBuilder();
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

class StaffWorkLeaveDayDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_SCHEDULED')
  static const StaffWorkLeaveDayDtoStateEnum NOT_SCHEDULED =
      _$staffWorkLeaveDayDtoStateEnum_NOT_SCHEDULED;
  @BuiltValueEnumConst(wireName: r'OBSERVED')
  static const StaffWorkLeaveDayDtoStateEnum OBSERVED =
      _$staffWorkLeaveDayDtoStateEnum_OBSERVED;
  @BuiltValueEnumConst(wireName: r'DISPUTED')
  static const StaffWorkLeaveDayDtoStateEnum DISPUTED =
      _$staffWorkLeaveDayDtoStateEnum_DISPUTED;
  @BuiltValueEnumConst(wireName: r'LEAVE')
  static const StaffWorkLeaveDayDtoStateEnum LEAVE =
      _$staffWorkLeaveDayDtoStateEnum_LEAVE;
  @BuiltValueEnumConst(wireName: r'TIME_EVIDENCE_UNRESOLVED')
  static const StaffWorkLeaveDayDtoStateEnum TIME_EVIDENCE_UNRESOLVED =
      _$staffWorkLeaveDayDtoStateEnum_TIME_EVIDENCE_UNRESOLVED;

  static Serializer<StaffWorkLeaveDayDtoStateEnum> get serializer =>
      _$staffWorkLeaveDayDtoStateEnumSerializer;

  const StaffWorkLeaveDayDtoStateEnum._(String name) : super(name);

  static BuiltSet<StaffWorkLeaveDayDtoStateEnum> get values =>
      _$staffWorkLeaveDayDtoStateEnumValues;
  static StaffWorkLeaveDayDtoStateEnum valueOf(String name) =>
      _$staffWorkLeaveDayDtoStateEnumValueOf(name);
}
