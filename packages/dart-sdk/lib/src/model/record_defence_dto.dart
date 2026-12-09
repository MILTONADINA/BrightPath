//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_defence_dto.g.dart';

/// RecordDefenceDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [defenceIntervalId] - The school-local defence interval being recorded against
/// * [attendance] - Actual attendance, recorded separately from the schedule
/// * [accommodation] - Accommodation text, or the literal 'none'
/// * [vocabularyVersion] - Programme decision vocabulary version bound to the defence
@BuiltValue()
abstract class RecordDefenceDto
    implements Built<RecordDefenceDto, RecordDefenceDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The school-local defence interval being recorded against
  @BuiltValueField(wireName: r'defence_interval_id')
  String get defenceIntervalId;

  /// Actual attendance, recorded separately from the schedule
  @BuiltValueField(wireName: r'attendance')
  RecordDefenceDtoAttendanceEnum get attendance;
  // enum attendanceEnum {  attended,  absent,  not_recorded,  };

  /// Accommodation text, or the literal 'none'
  @BuiltValueField(wireName: r'accommodation')
  String get accommodation;

  /// Programme decision vocabulary version bound to the defence
  @BuiltValueField(wireName: r'vocabulary_version')
  String get vocabularyVersion;

  RecordDefenceDto._();

  factory RecordDefenceDto([void updates(RecordDefenceDtoBuilder b)]) =
      _$RecordDefenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordDefenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordDefenceDto> get serializer =>
      _$RecordDefenceDtoSerializer();
}

class _$RecordDefenceDtoSerializer
    implements PrimitiveSerializer<RecordDefenceDto> {
  @override
  final Iterable<Type> types = const [RecordDefenceDto, _$RecordDefenceDto];

  @override
  final String wireName = r'RecordDefenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordDefenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'defence_interval_id';
    yield serializers.serialize(
      object.defenceIntervalId,
      specifiedType: const FullType(String),
    );
    yield r'attendance';
    yield serializers.serialize(
      object.attendance,
      specifiedType: const FullType(RecordDefenceDtoAttendanceEnum),
    );
    yield r'accommodation';
    yield serializers.serialize(
      object.accommodation,
      specifiedType: const FullType(String),
    );
    yield r'vocabulary_version';
    yield serializers.serialize(
      object.vocabularyVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordDefenceDto object, {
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
    required RecordDefenceDtoBuilder result,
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
        case r'defence_interval_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defenceIntervalId = valueDes;
          break;
        case r'attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordDefenceDtoAttendanceEnum,
                    ),
                  )
                  as RecordDefenceDtoAttendanceEnum;
          result.attendance = valueDes;
          break;
        case r'accommodation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accommodation = valueDes;
          break;
        case r'vocabulary_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vocabularyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordDefenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordDefenceDtoBuilder();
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

class RecordDefenceDtoAttendanceEnum extends EnumClass {
  /// Actual attendance, recorded separately from the schedule
  @BuiltValueEnumConst(wireName: r'attended')
  static const RecordDefenceDtoAttendanceEnum attended =
      _$recordDefenceDtoAttendanceEnum_attended;

  /// Actual attendance, recorded separately from the schedule
  @BuiltValueEnumConst(wireName: r'absent')
  static const RecordDefenceDtoAttendanceEnum absent =
      _$recordDefenceDtoAttendanceEnum_absent;

  /// Actual attendance, recorded separately from the schedule
  @BuiltValueEnumConst(wireName: r'not_recorded')
  static const RecordDefenceDtoAttendanceEnum notRecorded =
      _$recordDefenceDtoAttendanceEnum_notRecorded;

  static Serializer<RecordDefenceDtoAttendanceEnum> get serializer =>
      _$recordDefenceDtoAttendanceEnumSerializer;

  const RecordDefenceDtoAttendanceEnum._(String name) : super(name);

  static BuiltSet<RecordDefenceDtoAttendanceEnum> get values =>
      _$recordDefenceDtoAttendanceEnumValues;
  static RecordDefenceDtoAttendanceEnum valueOf(String name) =>
      _$recordDefenceDtoAttendanceEnumValueOf(name);
}
