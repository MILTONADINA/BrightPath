//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_offering_course_dto.g.dart';

/// CourseOfferingCourseDto
///
/// Properties:
/// * [id]
/// * [code]
/// * [name]
/// * [creditHours]
@BuiltValue()
abstract class CourseOfferingCourseDto
    implements Built<CourseOfferingCourseDto, CourseOfferingCourseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'credit_hours')
  num get creditHours;

  CourseOfferingCourseDto._();

  factory CourseOfferingCourseDto([
    void updates(CourseOfferingCourseDtoBuilder b),
  ]) = _$CourseOfferingCourseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseOfferingCourseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseOfferingCourseDto> get serializer =>
      _$CourseOfferingCourseDtoSerializer();
}

class _$CourseOfferingCourseDtoSerializer
    implements PrimitiveSerializer<CourseOfferingCourseDto> {
  @override
  final Iterable<Type> types = const [
    CourseOfferingCourseDto,
    _$CourseOfferingCourseDto,
  ];

  @override
  final String wireName = r'CourseOfferingCourseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseOfferingCourseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'credit_hours';
    yield serializers.serialize(
      object.creditHours,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseOfferingCourseDto object, {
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
    required CourseOfferingCourseDtoBuilder result,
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'credit_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.creditHours = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseOfferingCourseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseOfferingCourseDtoBuilder();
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
