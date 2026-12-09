//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_attendance_mark_dto.g.dart';

/// CorrectAttendanceMarkDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same correction
/// * [learnerId]
/// * [baseVersionNo] - version_no of the mark the reviewer saw: 1 is the commit mark, n is correction n. A stale base is refused with ATTENDANCE_CORRECTION_CONFLICT.
/// * [status]
/// * [reason]
@BuiltValue()
abstract class CorrectAttendanceMarkDto
    implements
        Built<CorrectAttendanceMarkDto, CorrectAttendanceMarkDtoBuilder> {
  /// Client intent; a replay returns the same correction
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// version_no of the mark the reviewer saw: 1 is the commit mark, n is correction n. A stale base is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  @BuiltValueField(wireName: r'status')
  CorrectAttendanceMarkDtoStatusEnum get status;
  // enum statusEnum {  PRESENT,  ABSENT,  EXCUSED,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  CorrectAttendanceMarkDto._();

  factory CorrectAttendanceMarkDto([
    void updates(CorrectAttendanceMarkDtoBuilder b),
  ]) = _$CorrectAttendanceMarkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectAttendanceMarkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectAttendanceMarkDto> get serializer =>
      _$CorrectAttendanceMarkDtoSerializer();
}

class _$CorrectAttendanceMarkDtoSerializer
    implements PrimitiveSerializer<CorrectAttendanceMarkDto> {
  @override
  final Iterable<Type> types = const [
    CorrectAttendanceMarkDto,
    _$CorrectAttendanceMarkDto,
  ];

  @override
  final String wireName = r'CorrectAttendanceMarkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectAttendanceMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CorrectAttendanceMarkDtoStatusEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectAttendanceMarkDto object, {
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
    required CorrectAttendanceMarkDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CorrectAttendanceMarkDtoStatusEnum,
                    ),
                  )
                  as CorrectAttendanceMarkDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectAttendanceMarkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectAttendanceMarkDtoBuilder();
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

class CorrectAttendanceMarkDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const CorrectAttendanceMarkDtoStatusEnum PRESENT =
      _$correctAttendanceMarkDtoStatusEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const CorrectAttendanceMarkDtoStatusEnum ABSENT =
      _$correctAttendanceMarkDtoStatusEnum_ABSENT;
  @BuiltValueEnumConst(wireName: r'EXCUSED')
  static const CorrectAttendanceMarkDtoStatusEnum EXCUSED =
      _$correctAttendanceMarkDtoStatusEnum_EXCUSED;

  static Serializer<CorrectAttendanceMarkDtoStatusEnum> get serializer =>
      _$correctAttendanceMarkDtoStatusEnumSerializer;

  const CorrectAttendanceMarkDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CorrectAttendanceMarkDtoStatusEnum> get values =>
      _$correctAttendanceMarkDtoStatusEnumValues;
  static CorrectAttendanceMarkDtoStatusEnum valueOf(String name) =>
      _$correctAttendanceMarkDtoStatusEnumValueOf(name);
}
