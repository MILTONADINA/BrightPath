//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolled_course_dto.g.dart';

/// EnrolledCourseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [courseCode]
/// * [courseName]
/// * [description]
/// * [creditHours]
/// * [theoryHours]
/// * [practicalHours]
/// * [level]
/// * [isElective]
/// * [isActive]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class EnrolledCourseDto
    implements Built<EnrolledCourseDto, EnrolledCourseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'course_code')
  String get courseCode;

  @BuiltValueField(wireName: r'course_name')
  String get courseName;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'credit_hours')
  num get creditHours;

  @BuiltValueField(wireName: r'theory_hours')
  num? get theoryHours;

  @BuiltValueField(wireName: r'practical_hours')
  num? get practicalHours;

  @BuiltValueField(wireName: r'level')
  num get level;

  @BuiltValueField(wireName: r'is_elective')
  bool get isElective;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  EnrolledCourseDto._();

  factory EnrolledCourseDto([void updates(EnrolledCourseDtoBuilder b)]) =
      _$EnrolledCourseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolledCourseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolledCourseDto> get serializer =>
      _$EnrolledCourseDtoSerializer();
}

class _$EnrolledCourseDtoSerializer
    implements PrimitiveSerializer<EnrolledCourseDto> {
  @override
  final Iterable<Type> types = const [EnrolledCourseDto, _$EnrolledCourseDto];

  @override
  final String wireName = r'EnrolledCourseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolledCourseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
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
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'credit_hours';
    yield serializers.serialize(
      object.creditHours,
      specifiedType: const FullType(num),
    );
    yield r'theory_hours';
    yield object.theoryHours == null
        ? null
        : serializers.serialize(
            object.theoryHours,
            specifiedType: const FullType.nullable(num),
          );
    yield r'practical_hours';
    yield object.practicalHours == null
        ? null
        : serializers.serialize(
            object.practicalHours,
            specifiedType: const FullType.nullable(num),
          );
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(num),
    );
    yield r'is_elective';
    yield serializers.serialize(
      object.isElective,
      specifiedType: const FullType(bool),
    );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolledCourseDto object, {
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
    required EnrolledCourseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'course_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseCode = valueDes;
          break;
        case r'course_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseName = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'credit_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.creditHours = valueDes;
          break;
        case r'theory_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.theoryHours = valueDes;
          break;
        case r'practical_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.practicalHours = valueDes;
          break;
        case r'level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.level = valueDes;
          break;
        case r'is_elective':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isElective = valueDes;
          break;
        case r'is_active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isActive = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolledCourseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolledCourseDtoBuilder();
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
