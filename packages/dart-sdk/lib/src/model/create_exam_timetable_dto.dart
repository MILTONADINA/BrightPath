//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_timetable_dto.g.dart';

/// CreateExamTimetableDto
///
/// Properties:
/// * [examPeriodId] - Exam period
/// * [courseOfferingId] - Course offering
/// * [examVenueId] - Exam venue
/// * [componentId] - Assessment component (FR-008); omit for a legacy single-row slot
/// * [examMode] - Examination mode (FR-001); omitted means written
/// * [examDate] - Exam date (YYYY-MM-DD)
/// * [startTime] - Start time (HH:mm)
/// * [endTime] - End time (HH:mm)
@BuiltValue()
abstract class CreateExamTimetableDto
    implements Built<CreateExamTimetableDto, CreateExamTimetableDtoBuilder> {
  /// Exam period
  @BuiltValueField(wireName: r'exam_period_id')
  String get examPeriodId;

  /// Course offering
  @BuiltValueField(wireName: r'course_offering_id')
  String get courseOfferingId;

  /// Exam venue
  @BuiltValueField(wireName: r'exam_venue_id')
  String? get examVenueId;

  /// Assessment component (FR-008); omit for a legacy single-row slot
  @BuiltValueField(wireName: r'component_id')
  String? get componentId;

  /// Examination mode (FR-001); omitted means written
  @BuiltValueField(wireName: r'exam_mode')
  CreateExamTimetableDtoExamModeEnum? get examMode;
  // enum examModeEnum {  written,  practical,  oral,  competency,  external,  digital,  take_home,  };

  /// Exam date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'exam_date')
  String get examDate;

  /// Start time (HH:mm)
  @BuiltValueField(wireName: r'start_time')
  String get startTime;

  /// End time (HH:mm)
  @BuiltValueField(wireName: r'end_time')
  String get endTime;

  CreateExamTimetableDto._();

  factory CreateExamTimetableDto([
    void updates(CreateExamTimetableDtoBuilder b),
  ]) = _$CreateExamTimetableDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamTimetableDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamTimetableDto> get serializer =>
      _$CreateExamTimetableDtoSerializer();
}

class _$CreateExamTimetableDtoSerializer
    implements PrimitiveSerializer<CreateExamTimetableDto> {
  @override
  final Iterable<Type> types = const [
    CreateExamTimetableDto,
    _$CreateExamTimetableDto,
  ];

  @override
  final String wireName = r'CreateExamTimetableDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamTimetableDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_period_id';
    yield serializers.serialize(
      object.examPeriodId,
      specifiedType: const FullType(String),
    );
    yield r'course_offering_id';
    yield serializers.serialize(
      object.courseOfferingId,
      specifiedType: const FullType(String),
    );
    if (object.examVenueId != null) {
      yield r'exam_venue_id';
      yield serializers.serialize(
        object.examVenueId,
        specifiedType: const FullType(String),
      );
    }
    if (object.componentId != null) {
      yield r'component_id';
      yield serializers.serialize(
        object.componentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.examMode != null) {
      yield r'exam_mode';
      yield serializers.serialize(
        object.examMode,
        specifiedType: const FullType(CreateExamTimetableDtoExamModeEnum),
      );
    }
    yield r'exam_date';
    yield serializers.serialize(
      object.examDate,
      specifiedType: const FullType(String),
    );
    yield r'start_time';
    yield serializers.serialize(
      object.startTime,
      specifiedType: const FullType(String),
    );
    yield r'end_time';
    yield serializers.serialize(
      object.endTime,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamTimetableDto object, {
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
    required CreateExamTimetableDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examPeriodId = valueDes;
          break;
        case r'course_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseOfferingId = valueDes;
          break;
        case r'exam_venue_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examVenueId = valueDes;
          break;
        case r'component_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentId = valueDes;
          break;
        case r'exam_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateExamTimetableDtoExamModeEnum,
                    ),
                  )
                  as CreateExamTimetableDtoExamModeEnum;
          result.examMode = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExamTimetableDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamTimetableDtoBuilder();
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

class CreateExamTimetableDtoExamModeEnum extends EnumClass {
  /// Examination mode (FR-001); omitted means written
  @BuiltValueEnumConst(wireName: r'written')
  static const CreateExamTimetableDtoExamModeEnum written =
      _$createExamTimetableDtoExamModeEnum_written;

  /// Examination mode (FR-001); omitted means written
  @BuiltValueEnumConst(wireName: r'practical')
  static const CreateExamTimetableDtoExamModeEnum practical =
      _$createExamTimetableDtoExamModeEnum_practical;

  /// Examination mode (FR-001); omitted means written
  @BuiltValueEnumConst(wireName: r'oral')
  static const CreateExamTimetableDtoExamModeEnum oral =
      _$createExamTimetableDtoExamModeEnum_oral;

  /// Examination mode (FR-001); omitted means written
  @BuiltValueEnumConst(wireName: r'competency')
  static const CreateExamTimetableDtoExamModeEnum competency =
      _$createExamTimetableDtoExamModeEnum_competency;

  /// Examination mode (FR-001); omitted means written
  @BuiltValueEnumConst(wireName: r'external')
  static const CreateExamTimetableDtoExamModeEnum external_ =
      _$createExamTimetableDtoExamModeEnum_external_;

  /// Examination mode (FR-001); omitted means written
  @BuiltValueEnumConst(wireName: r'digital')
  static const CreateExamTimetableDtoExamModeEnum digital =
      _$createExamTimetableDtoExamModeEnum_digital;

  /// Examination mode (FR-001); omitted means written
  @BuiltValueEnumConst(wireName: r'take_home')
  static const CreateExamTimetableDtoExamModeEnum takeHome =
      _$createExamTimetableDtoExamModeEnum_takeHome;

  static Serializer<CreateExamTimetableDtoExamModeEnum> get serializer =>
      _$createExamTimetableDtoExamModeEnumSerializer;

  const CreateExamTimetableDtoExamModeEnum._(String name) : super(name);

  static BuiltSet<CreateExamTimetableDtoExamModeEnum> get values =>
      _$createExamTimetableDtoExamModeEnumValues;
  static CreateExamTimetableDtoExamModeEnum valueOf(String name) =>
      _$createExamTimetableDtoExamModeEnumValueOf(name);
}
