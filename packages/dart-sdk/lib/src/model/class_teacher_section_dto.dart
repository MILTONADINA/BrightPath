//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/class_teacher_name_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_teacher_section_dto.g.dart';

/// ClassTeacherSectionDto
///
/// Properties:
/// * [sectionId]
/// * [sectionName]
/// * [className]
/// * [academicYearName]
/// * [teacher]
@BuiltValue()
abstract class ClassTeacherSectionDto
    implements Built<ClassTeacherSectionDto, ClassTeacherSectionDtoBuilder> {
  @BuiltValueField(wireName: r'section_id')
  String get sectionId;

  @BuiltValueField(wireName: r'section_name')
  String get sectionName;

  @BuiltValueField(wireName: r'class_name')
  String? get className;

  @BuiltValueField(wireName: r'academic_year_name')
  String? get academicYearName;

  @BuiltValueField(wireName: r'teacher')
  ClassTeacherNameDto? get teacher;

  ClassTeacherSectionDto._();

  factory ClassTeacherSectionDto(
          [void updates(ClassTeacherSectionDtoBuilder b)]) =
      _$ClassTeacherSectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassTeacherSectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassTeacherSectionDto> get serializer =>
      _$ClassTeacherSectionDtoSerializer();
}

class _$ClassTeacherSectionDtoSerializer
    implements PrimitiveSerializer<ClassTeacherSectionDto> {
  @override
  final Iterable<Type> types = const [
    ClassTeacherSectionDto,
    _$ClassTeacherSectionDto
  ];

  @override
  final String wireName = r'ClassTeacherSectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassTeacherSectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'section_id';
    yield serializers.serialize(
      object.sectionId,
      specifiedType: const FullType(String),
    );
    yield r'section_name';
    yield serializers.serialize(
      object.sectionName,
      specifiedType: const FullType(String),
    );
    yield r'class_name';
    yield object.className == null
        ? null
        : serializers.serialize(
            object.className,
            specifiedType: const FullType.nullable(String),
          );
    yield r'academic_year_name';
    yield object.academicYearName == null
        ? null
        : serializers.serialize(
            object.academicYearName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'teacher';
    yield object.teacher == null
        ? null
        : serializers.serialize(
            object.teacher,
            specifiedType: const FullType.nullable(ClassTeacherNameDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassTeacherSectionDto object, {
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
    required ClassTeacherSectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'section_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sectionId = valueDes;
          break;
        case r'section_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sectionName = valueDes;
          break;
        case r'class_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.className = valueDes;
          break;
        case r'academic_year_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.academicYearName = valueDes;
          break;
        case r'teacher':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(ClassTeacherNameDto),
          ) as ClassTeacherNameDto?;
          if (valueDes == null) continue;
          result.teacher.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassTeacherSectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassTeacherSectionDtoBuilder();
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
