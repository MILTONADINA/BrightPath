//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/class_form_teacher_dto.dart';
import 'package:brightpath_api/src/model/class_form_year_ref_dto.dart';
import 'package:brightpath_api/src/model/class_form_count_dto.dart';
import 'package:brightpath_api/src/model/class_form_grade_level_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_form_class_dto.g.dart';

/// ClassFormClassDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [organizationId]
/// * [gradeLevelId]
/// * [academicYearId]
/// * [classTeacherId]
/// * [capacity]
/// * [roomNumber]
/// * [gradeLevels]
/// * [academicYears]
/// * [staff]
/// * [count]
@BuiltValue()
abstract class ClassFormClassDto
    implements Built<ClassFormClassDto, ClassFormClassDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  @BuiltValueField(wireName: r'class_teacher_id')
  String? get classTeacherId;

  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  @BuiltValueField(wireName: r'room_number')
  String? get roomNumber;

  @BuiltValueField(wireName: r'grade_levels')
  ClassFormGradeLevelRefDto? get gradeLevels;

  @BuiltValueField(wireName: r'academic_years')
  ClassFormYearRefDto? get academicYears;

  @BuiltValueField(wireName: r'staff')
  ClassFormTeacherDto? get staff;

  @BuiltValueField(wireName: r'_count')
  ClassFormCountDto get count;

  ClassFormClassDto._();

  factory ClassFormClassDto([void updates(ClassFormClassDtoBuilder b)]) =
      _$ClassFormClassDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassFormClassDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassFormClassDto> get serializer =>
      _$ClassFormClassDtoSerializer();
}

class _$ClassFormClassDtoSerializer
    implements PrimitiveSerializer<ClassFormClassDto> {
  @override
  final Iterable<Type> types = const [ClassFormClassDto, _$ClassFormClassDto];

  @override
  final String wireName = r'ClassFormClassDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassFormClassDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'grade_level_id';
    yield object.gradeLevelId == null
        ? null
        : serializers.serialize(
            object.gradeLevelId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'academic_year_id';
    yield object.academicYearId == null
        ? null
        : serializers.serialize(
            object.academicYearId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_teacher_id';
    yield object.classTeacherId == null
        ? null
        : serializers.serialize(
            object.classTeacherId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capacity';
    yield object.capacity == null
        ? null
        : serializers.serialize(
            object.capacity,
            specifiedType: const FullType.nullable(num),
          );
    yield r'room_number';
    yield object.roomNumber == null
        ? null
        : serializers.serialize(
            object.roomNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'grade_levels';
    yield object.gradeLevels == null
        ? null
        : serializers.serialize(
            object.gradeLevels,
            specifiedType: const FullType.nullable(ClassFormGradeLevelRefDto),
          );
    yield r'academic_years';
    yield object.academicYears == null
        ? null
        : serializers.serialize(
            object.academicYears,
            specifiedType: const FullType.nullable(ClassFormYearRefDto),
          );
    yield r'staff';
    yield object.staff == null
        ? null
        : serializers.serialize(
            object.staff,
            specifiedType: const FullType.nullable(ClassFormTeacherDto),
          );
    yield r'_count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(ClassFormCountDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassFormClassDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ClassFormClassDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'grade_level_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.gradeLevelId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.academicYearId = valueDes;
          break;
        case r'class_teacher_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.classTeacherId = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        case r'room_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.roomNumber = valueDes;
          break;
        case r'grade_levels':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(ClassFormGradeLevelRefDto),
          ) as ClassFormGradeLevelRefDto?;
          if (valueDes == null) continue;
          result.gradeLevels.replace(valueDes);
          break;
        case r'academic_years':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(ClassFormYearRefDto),
          ) as ClassFormYearRefDto?;
          if (valueDes == null) continue;
          result.academicYears.replace(valueDes);
          break;
        case r'staff':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(ClassFormTeacherDto),
          ) as ClassFormTeacherDto?;
          if (valueDes == null) continue;
          result.staff.replace(valueDes);
          break;
        case r'_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ClassFormCountDto),
          ) as ClassFormCountDto;
          result.count.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassFormClassDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassFormClassDtoBuilder();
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
