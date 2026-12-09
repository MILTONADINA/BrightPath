//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_graduation_registration_event_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_graduation_attendance_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_registration_dto.g.dart';

/// TertiaryGraduationRegistrationDto
///
/// Properties:
/// * [id]
/// * [ceremonyId]
/// * [awardId]
/// * [state]
/// * [createdAt]
/// * [events] - Retained history, oldest first (a cancel never deletes)
/// * [attendance] - Attendance versions, oldest first; empty when none is recorded
@BuiltValue()
abstract class TertiaryGraduationRegistrationDto
    implements
        Built<
          TertiaryGraduationRegistrationDto,
          TertiaryGraduationRegistrationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'ceremony_id')
  String get ceremonyId;

  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  @BuiltValueField(wireName: r'state')
  TertiaryGraduationRegistrationDtoStateEnum get state;
  // enum stateEnum {  RESERVED,  CANCELLED,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Retained history, oldest first (a cancel never deletes)
  @BuiltValueField(wireName: r'events')
  BuiltList<TertiaryGraduationRegistrationEventDto> get events;

  /// Attendance versions, oldest first; empty when none is recorded
  @BuiltValueField(wireName: r'attendance')
  BuiltList<TertiaryGraduationAttendanceVersionDto> get attendance;

  TertiaryGraduationRegistrationDto._();

  factory TertiaryGraduationRegistrationDto([
    void updates(TertiaryGraduationRegistrationDtoBuilder b),
  ]) = _$TertiaryGraduationRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationRegistrationDto> get serializer =>
      _$TertiaryGraduationRegistrationDtoSerializer();
}

class _$TertiaryGraduationRegistrationDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationRegistrationDto,
    _$TertiaryGraduationRegistrationDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationRegistrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'ceremony_id';
    yield serializers.serialize(
      object.ceremonyId,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryGraduationRegistrationDtoStateEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'events';
    yield serializers.serialize(
      object.events,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryGraduationRegistrationEventDto),
      ]),
    );
    yield r'attendance';
    yield serializers.serialize(
      object.attendance,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryGraduationAttendanceVersionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationRegistrationDto object, {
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
    required TertiaryGraduationRegistrationDtoBuilder result,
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
        case r'ceremony_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyId = valueDes;
          break;
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryGraduationRegistrationDtoStateEnum,
                    ),
                  )
                  as TertiaryGraduationRegistrationDtoStateEnum;
          result.state = valueDes;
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
        case r'events':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryGraduationRegistrationEventDto),
                    ]),
                  )
                  as BuiltList<TertiaryGraduationRegistrationEventDto>;
          result.events.replace(valueDes);
          break;
        case r'attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryGraduationAttendanceVersionDto),
                    ]),
                  )
                  as BuiltList<TertiaryGraduationAttendanceVersionDto>;
          result.attendance.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationRegistrationDtoBuilder();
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

class TertiaryGraduationRegistrationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const TertiaryGraduationRegistrationDtoStateEnum RESERVED =
      _$tertiaryGraduationRegistrationDtoStateEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'CANCELLED')
  static const TertiaryGraduationRegistrationDtoStateEnum CANCELLED =
      _$tertiaryGraduationRegistrationDtoStateEnum_CANCELLED;

  static Serializer<TertiaryGraduationRegistrationDtoStateEnum>
  get serializer => _$tertiaryGraduationRegistrationDtoStateEnumSerializer;

  const TertiaryGraduationRegistrationDtoStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryGraduationRegistrationDtoStateEnum> get values =>
      _$tertiaryGraduationRegistrationDtoStateEnumValues;
  static TertiaryGraduationRegistrationDtoStateEnum valueOf(String name) =>
      _$tertiaryGraduationRegistrationDtoStateEnumValueOf(name);
}
