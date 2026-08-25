//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_course_dto.g.dart';

/// CreateCourseDto
///
/// Properties:
/// * [courseCode] - Course code
/// * [courseName] - Course name
/// * [description] - Course description
/// * [creditHours] - Credit hours
/// * [theoryHours] - Theory hours
/// * [practicalHours] - Practical hours
/// * [level] - Course level
/// * [isElective] - Whether the course is an elective
/// * [isActive] - Whether the course is active
/// * [programId] - Program ID to link course to
@BuiltValue()
abstract class CreateCourseDto
    implements Built<CreateCourseDto, CreateCourseDtoBuilder> {
  /// Course code
  @BuiltValueField(wireName: r'course_code')
  String get courseCode;

  /// Course name
  @BuiltValueField(wireName: r'course_name')
  String get courseName;

  /// Course description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Credit hours
  @BuiltValueField(wireName: r'credit_hours')
  num get creditHours;

  /// Theory hours
  @BuiltValueField(wireName: r'theory_hours')
  num? get theoryHours;

  /// Practical hours
  @BuiltValueField(wireName: r'practical_hours')
  num? get practicalHours;

  /// Course level
  @BuiltValueField(wireName: r'level')
  num get level;

  /// Whether the course is an elective
  @BuiltValueField(wireName: r'is_elective')
  bool? get isElective;

  /// Whether the course is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Program ID to link course to
  @BuiltValueField(wireName: r'program_id')
  String? get programId;

  CreateCourseDto._();

  factory CreateCourseDto([void updates(CreateCourseDtoBuilder b)]) =
      _$CreateCourseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCourseDtoBuilder b) => b
    ..theoryHours = 0
    ..practicalHours = 0
    ..isElective = false
    ..isActive = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCourseDto> get serializer =>
      _$CreateCourseDtoSerializer();
}

class _$CreateCourseDtoSerializer
    implements PrimitiveSerializer<CreateCourseDto> {
  @override
  final Iterable<Type> types = const [CreateCourseDto, _$CreateCourseDto];

  @override
  final String wireName = r'CreateCourseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCourseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_code';
    yield serializers.serialize(
      object.courseCode,
      specifiedType: const FullType(String),
    );
    yield r'course_name';
    yield serializers.serialize(
      object.courseName,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'credit_hours';
    yield serializers.serialize(
      object.creditHours,
      specifiedType: const FullType(num),
    );
    if (object.theoryHours != null) {
      yield r'theory_hours';
      yield serializers.serialize(
        object.theoryHours,
        specifiedType: const FullType(num),
      );
    }
    if (object.practicalHours != null) {
      yield r'practical_hours';
      yield serializers.serialize(
        object.practicalHours,
        specifiedType: const FullType(num),
      );
    }
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(num),
    );
    if (object.isElective != null) {
      yield r'is_elective';
      yield serializers.serialize(
        object.isElective,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.programId != null) {
      yield r'program_id';
      yield serializers.serialize(
        object.programId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCourseDto object, {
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
    required CreateCourseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseCode = valueDes;
          break;
        case r'course_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseName = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'credit_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.creditHours = valueDes;
          break;
        case r'theory_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.theoryHours = valueDes;
          break;
        case r'practical_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.practicalHours = valueDes;
          break;
        case r'level':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.level = valueDes;
          break;
        case r'is_elective':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isElective = valueDes;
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
        case r'program_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCourseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCourseDtoBuilder();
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
