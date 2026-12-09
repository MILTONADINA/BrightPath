//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_exam_slot_dto.g.dart';

/// UpdateExamSlotDto
///
/// Properties:
/// * [courseId]
/// * [examDate] - Exam date (YYYY-MM-DD)
/// * [startTime] - Start time (HH:mm)
/// * [endTime] - End time (HH:mm)
/// * [venue] - Venue label
/// * [invigilatorId] - Invigilator staff member
/// * [termId]
@BuiltValue()
abstract class UpdateExamSlotDto
    implements Built<UpdateExamSlotDto, UpdateExamSlotDtoBuilder> {
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  /// Exam date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'exam_date')
  String? get examDate;

  /// Start time (HH:mm)
  @BuiltValueField(wireName: r'start_time')
  String? get startTime;

  /// End time (HH:mm)
  @BuiltValueField(wireName: r'end_time')
  String? get endTime;

  /// Venue label
  @BuiltValueField(wireName: r'venue')
  String? get venue;

  /// Invigilator staff member
  @BuiltValueField(wireName: r'invigilator_id')
  String? get invigilatorId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  UpdateExamSlotDto._();

  factory UpdateExamSlotDto([void updates(UpdateExamSlotDtoBuilder b)]) =
      _$UpdateExamSlotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateExamSlotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateExamSlotDto> get serializer =>
      _$UpdateExamSlotDtoSerializer();
}

class _$UpdateExamSlotDtoSerializer
    implements PrimitiveSerializer<UpdateExamSlotDto> {
  @override
  final Iterable<Type> types = const [UpdateExamSlotDto, _$UpdateExamSlotDto];

  @override
  final String wireName = r'UpdateExamSlotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateExamSlotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.examDate != null) {
      yield r'exam_date';
      yield serializers.serialize(
        object.examDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.startTime != null) {
      yield r'start_time';
      yield serializers.serialize(
        object.startTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.endTime != null) {
      yield r'end_time';
      yield serializers.serialize(
        object.endTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.venue != null) {
      yield r'venue';
      yield serializers.serialize(
        object.venue,
        specifiedType: const FullType(String),
      );
    }
    if (object.invigilatorId != null) {
      yield r'invigilator_id';
      yield serializers.serialize(
        object.invigilatorId,
        specifiedType: const FullType(String),
      );
    }
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateExamSlotDto object, {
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
    required UpdateExamSlotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'exam_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examDate = valueDes;
          break;
        case r'start_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endTime = valueDes;
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venue = valueDes;
          break;
        case r'invigilator_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invigilatorId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateExamSlotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateExamSlotDtoBuilder();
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
