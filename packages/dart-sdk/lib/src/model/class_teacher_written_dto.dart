//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_teacher_written_dto.g.dart';

/// ClassTeacherWrittenDto
///
/// Properties:
/// * [sectionId]
/// * [teacherStaffId]
@BuiltValue()
abstract class ClassTeacherWrittenDto
    implements Built<ClassTeacherWrittenDto, ClassTeacherWrittenDtoBuilder> {
  @BuiltValueField(wireName: r'section_id')
  String get sectionId;

  @BuiltValueField(wireName: r'teacher_staff_id')
  String? get teacherStaffId;

  ClassTeacherWrittenDto._();

  factory ClassTeacherWrittenDto(
          [void updates(ClassTeacherWrittenDtoBuilder b)]) =
      _$ClassTeacherWrittenDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassTeacherWrittenDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassTeacherWrittenDto> get serializer =>
      _$ClassTeacherWrittenDtoSerializer();
}

class _$ClassTeacherWrittenDtoSerializer
    implements PrimitiveSerializer<ClassTeacherWrittenDto> {
  @override
  final Iterable<Type> types = const [
    ClassTeacherWrittenDto,
    _$ClassTeacherWrittenDto
  ];

  @override
  final String wireName = r'ClassTeacherWrittenDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassTeacherWrittenDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'section_id';
    yield serializers.serialize(
      object.sectionId,
      specifiedType: const FullType(String),
    );
    yield r'teacher_staff_id';
    yield object.teacherStaffId == null
        ? null
        : serializers.serialize(
            object.teacherStaffId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassTeacherWrittenDto object, {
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
    required ClassTeacherWrittenDtoBuilder result,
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
        case r'teacher_staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.teacherStaffId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassTeacherWrittenDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassTeacherWrittenDtoBuilder();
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
