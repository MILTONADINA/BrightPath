//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/course_offering_course_dto.dart';
import 'package:brightpath_api/src/model/course_offering_lecturer_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_offering_list_item_dto.g.dart';

/// CourseOfferingListItemDto
///
/// Properties:
/// * [id]
/// * [academicYearId]
/// * [semester]
/// * [maxEnrollment]
/// * [currentEnrollment]
/// * [venue]
/// * [scheduleDetails]
/// * [isActive]
/// * [course]
/// * [lecturer]
@BuiltValue()
abstract class CourseOfferingListItemDto
    implements
        Built<CourseOfferingListItemDto, CourseOfferingListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'semester')
  num get semester;

  @BuiltValueField(wireName: r'max_enrollment')
  JsonObject? get maxEnrollment;

  @BuiltValueField(wireName: r'current_enrollment')
  num get currentEnrollment;

  @BuiltValueField(wireName: r'venue')
  String? get venue;

  @BuiltValueField(wireName: r'schedule_details')
  String? get scheduleDetails;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'course')
  CourseOfferingCourseDto get course;

  @BuiltValueField(wireName: r'lecturer')
  CourseOfferingLecturerDto? get lecturer;

  CourseOfferingListItemDto._();

  factory CourseOfferingListItemDto([
    void updates(CourseOfferingListItemDtoBuilder b),
  ]) = _$CourseOfferingListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseOfferingListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseOfferingListItemDto> get serializer =>
      _$CourseOfferingListItemDtoSerializer();
}

class _$CourseOfferingListItemDtoSerializer
    implements PrimitiveSerializer<CourseOfferingListItemDto> {
  @override
  final Iterable<Type> types = const [
    CourseOfferingListItemDto,
    _$CourseOfferingListItemDto,
  ];

  @override
  final String wireName = r'CourseOfferingListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseOfferingListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'semester';
    yield serializers.serialize(
      object.semester,
      specifiedType: const FullType(num),
    );
    if (object.maxEnrollment != null) {
      yield r'max_enrollment';
      yield serializers.serialize(
        object.maxEnrollment,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'current_enrollment';
    yield serializers.serialize(
      object.currentEnrollment,
      specifiedType: const FullType(num),
    );
    if (object.venue != null) {
      yield r'venue';
      yield serializers.serialize(
        object.venue,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.scheduleDetails != null) {
      yield r'schedule_details';
      yield serializers.serialize(
        object.scheduleDetails,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'course';
    yield serializers.serialize(
      object.course,
      specifiedType: const FullType(CourseOfferingCourseDto),
    );
    if (object.lecturer != null) {
      yield r'lecturer';
      yield serializers.serialize(
        object.lecturer,
        specifiedType: const FullType.nullable(CourseOfferingLecturerDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseOfferingListItemDto object, {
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
    required CourseOfferingListItemDtoBuilder result,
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
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'semester':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.semester = valueDes;
          break;
        case r'max_enrollment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.maxEnrollment = valueDes;
          break;
        case r'current_enrollment':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentEnrollment = valueDes;
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.venue = valueDes;
          break;
        case r'schedule_details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.scheduleDetails = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'course':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CourseOfferingCourseDto),
                  )
                  as CourseOfferingCourseDto;
          result.course.replace(valueDes);
          break;
        case r'lecturer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CourseOfferingLecturerDto,
                    ),
                  )
                  as CourseOfferingLecturerDto?;
          if (valueDes == null) continue;
          result.lecturer.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseOfferingListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseOfferingListItemDtoBuilder();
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
