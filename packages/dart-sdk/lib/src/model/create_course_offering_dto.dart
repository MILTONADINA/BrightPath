//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_course_offering_dto.g.dart';

/// CreateCourseOfferingDto
///
/// Properties:
/// * [courseId] - Course being offered
/// * [academicYearId] - Academic year of the offering
/// * [semester] - Semester number
/// * [lecturerId] - Assigned lecturer
/// * [maxEnrollment] - Enrollment capacity
/// * [venue] - Venue
/// * [scheduleDetails] - Free-text schedule details
/// * [isActive] - Whether the offering is active
@BuiltValue()
abstract class CreateCourseOfferingDto
    implements Built<CreateCourseOfferingDto, CreateCourseOfferingDtoBuilder> {
  /// Course being offered
  @BuiltValueField(wireName: r'course_id')
  String get courseId;

  /// Academic year of the offering
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Semester number
  @BuiltValueField(wireName: r'semester')
  num get semester;

  /// Assigned lecturer
  @BuiltValueField(wireName: r'lecturer_id')
  String? get lecturerId;

  /// Enrollment capacity
  @BuiltValueField(wireName: r'max_enrollment')
  num? get maxEnrollment;

  /// Venue
  @BuiltValueField(wireName: r'venue')
  String? get venue;

  /// Free-text schedule details
  @BuiltValueField(wireName: r'schedule_details')
  String? get scheduleDetails;

  /// Whether the offering is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  CreateCourseOfferingDto._();

  factory CreateCourseOfferingDto([
    void updates(CreateCourseOfferingDtoBuilder b),
  ]) = _$CreateCourseOfferingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCourseOfferingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCourseOfferingDto> get serializer =>
      _$CreateCourseOfferingDtoSerializer();
}

class _$CreateCourseOfferingDtoSerializer
    implements PrimitiveSerializer<CreateCourseOfferingDto> {
  @override
  final Iterable<Type> types = const [
    CreateCourseOfferingDto,
    _$CreateCourseOfferingDto,
  ];

  @override
  final String wireName = r'CreateCourseOfferingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCourseOfferingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_id';
    yield serializers.serialize(
      object.courseId,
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
    if (object.lecturerId != null) {
      yield r'lecturer_id';
      yield serializers.serialize(
        object.lecturerId,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxEnrollment != null) {
      yield r'max_enrollment';
      yield serializers.serialize(
        object.maxEnrollment,
        specifiedType: const FullType(num),
      );
    }
    if (object.venue != null) {
      yield r'venue';
      yield serializers.serialize(
        object.venue,
        specifiedType: const FullType(String),
      );
    }
    if (object.scheduleDetails != null) {
      yield r'schedule_details';
      yield serializers.serialize(
        object.scheduleDetails,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCourseOfferingDto object, {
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
    required CreateCourseOfferingDtoBuilder result,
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
        case r'lecturer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lecturerId = valueDes;
          break;
        case r'max_enrollment':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxEnrollment = valueDes;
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
        case r'schedule_details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCourseOfferingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCourseOfferingDtoBuilder();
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
