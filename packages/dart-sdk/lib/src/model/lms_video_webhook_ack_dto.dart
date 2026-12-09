//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_webhook_ack_dto.g.dart';

/// LmsVideoWebhookAckDto
///
/// Properties:
/// * [outcome] - accepted: minimized evidence stored; replay: event id already recorded, no new effect; held: session not reconciled yet, held and not applied.
/// * [attendanceEffect] - Participation never marks attendance (FR-003); always \"none\".
@BuiltValue()
abstract class LmsVideoWebhookAckDto
    implements Built<LmsVideoWebhookAckDto, LmsVideoWebhookAckDtoBuilder> {
  /// accepted: minimized evidence stored; replay: event id already recorded, no new effect; held: session not reconciled yet, held and not applied.
  @BuiltValueField(wireName: r'outcome')
  LmsVideoWebhookAckDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  accepted,  replay,  held,  };

  /// Participation never marks attendance (FR-003); always \"none\".
  @BuiltValueField(wireName: r'attendance_effect')
  LmsVideoWebhookAckDtoAttendanceEffectEnum get attendanceEffect;
  // enum attendanceEffectEnum {  none,  };

  LmsVideoWebhookAckDto._();

  factory LmsVideoWebhookAckDto([
    void updates(LmsVideoWebhookAckDtoBuilder b),
  ]) = _$LmsVideoWebhookAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoWebhookAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoWebhookAckDto> get serializer =>
      _$LmsVideoWebhookAckDtoSerializer();
}

class _$LmsVideoWebhookAckDtoSerializer
    implements PrimitiveSerializer<LmsVideoWebhookAckDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoWebhookAckDto,
    _$LmsVideoWebhookAckDto,
  ];

  @override
  final String wireName = r'LmsVideoWebhookAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoWebhookAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(LmsVideoWebhookAckDtoOutcomeEnum),
    );
    yield r'attendance_effect';
    yield serializers.serialize(
      object.attendanceEffect,
      specifiedType: const FullType(LmsVideoWebhookAckDtoAttendanceEffectEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoWebhookAckDto object, {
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
    required LmsVideoWebhookAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoWebhookAckDtoOutcomeEnum,
                    ),
                  )
                  as LmsVideoWebhookAckDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'attendance_effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoWebhookAckDtoAttendanceEffectEnum,
                    ),
                  )
                  as LmsVideoWebhookAckDtoAttendanceEffectEnum;
          result.attendanceEffect = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoWebhookAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoWebhookAckDtoBuilder();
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

class LmsVideoWebhookAckDtoOutcomeEnum extends EnumClass {
  /// accepted: minimized evidence stored; replay: event id already recorded, no new effect; held: session not reconciled yet, held and not applied.
  @BuiltValueEnumConst(wireName: r'accepted')
  static const LmsVideoWebhookAckDtoOutcomeEnum accepted =
      _$lmsVideoWebhookAckDtoOutcomeEnum_accepted;

  /// accepted: minimized evidence stored; replay: event id already recorded, no new effect; held: session not reconciled yet, held and not applied.
  @BuiltValueEnumConst(wireName: r'replay')
  static const LmsVideoWebhookAckDtoOutcomeEnum replay =
      _$lmsVideoWebhookAckDtoOutcomeEnum_replay;

  /// accepted: minimized evidence stored; replay: event id already recorded, no new effect; held: session not reconciled yet, held and not applied.
  @BuiltValueEnumConst(wireName: r'held')
  static const LmsVideoWebhookAckDtoOutcomeEnum held =
      _$lmsVideoWebhookAckDtoOutcomeEnum_held;

  static Serializer<LmsVideoWebhookAckDtoOutcomeEnum> get serializer =>
      _$lmsVideoWebhookAckDtoOutcomeEnumSerializer;

  const LmsVideoWebhookAckDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<LmsVideoWebhookAckDtoOutcomeEnum> get values =>
      _$lmsVideoWebhookAckDtoOutcomeEnumValues;
  static LmsVideoWebhookAckDtoOutcomeEnum valueOf(String name) =>
      _$lmsVideoWebhookAckDtoOutcomeEnumValueOf(name);
}

class LmsVideoWebhookAckDtoAttendanceEffectEnum extends EnumClass {
  /// Participation never marks attendance (FR-003); always \"none\".
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsVideoWebhookAckDtoAttendanceEffectEnum none =
      _$lmsVideoWebhookAckDtoAttendanceEffectEnum_none;

  static Serializer<LmsVideoWebhookAckDtoAttendanceEffectEnum> get serializer =>
      _$lmsVideoWebhookAckDtoAttendanceEffectEnumSerializer;

  const LmsVideoWebhookAckDtoAttendanceEffectEnum._(String name) : super(name);

  static BuiltSet<LmsVideoWebhookAckDtoAttendanceEffectEnum> get values =>
      _$lmsVideoWebhookAckDtoAttendanceEffectEnumValues;
  static LmsVideoWebhookAckDtoAttendanceEffectEnum valueOf(String name) =>
      _$lmsVideoWebhookAckDtoAttendanceEffectEnumValueOf(name);
}
