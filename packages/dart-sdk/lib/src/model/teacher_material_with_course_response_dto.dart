//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/teacher_material_subject_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'teacher_material_with_course_response_dto.g.dart';

/// TeacherMaterialWithCourseResponseDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [description]
/// * [fileUrl] - Always null: the stored key never leaves the backend
/// * [hasFile]
/// * [externalUrl]
/// * [fileType] - The material_type of the row
/// * [createdAt]
/// * [subjects]
/// * [courseId]
/// * [courseName]
@BuiltValue()
abstract class TeacherMaterialWithCourseResponseDto
    implements
        Built<
          TeacherMaterialWithCourseResponseDto,
          TeacherMaterialWithCourseResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Always null: the stored key never leaves the backend
  @BuiltValueField(wireName: r'file_url')
  String? get fileUrl;

  @BuiltValueField(wireName: r'has_file')
  bool get hasFile;

  @BuiltValueField(wireName: r'external_url')
  String? get externalUrl;

  /// The material_type of the row
  @BuiltValueField(wireName: r'file_type')
  String? get fileType;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'subjects')
  TeacherMaterialSubjectDto? get subjects;

  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  @BuiltValueField(wireName: r'course_name')
  String? get courseName;

  TeacherMaterialWithCourseResponseDto._();

  factory TeacherMaterialWithCourseResponseDto([
    void updates(TeacherMaterialWithCourseResponseDtoBuilder b),
  ]) = _$TeacherMaterialWithCourseResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TeacherMaterialWithCourseResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TeacherMaterialWithCourseResponseDto> get serializer =>
      _$TeacherMaterialWithCourseResponseDtoSerializer();
}

class _$TeacherMaterialWithCourseResponseDtoSerializer
    implements PrimitiveSerializer<TeacherMaterialWithCourseResponseDto> {
  @override
  final Iterable<Type> types = const [
    TeacherMaterialWithCourseResponseDto,
    _$TeacherMaterialWithCourseResponseDto,
  ];

  @override
  final String wireName = r'TeacherMaterialWithCourseResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TeacherMaterialWithCourseResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'file_url';
    yield object.fileUrl == null
        ? null
        : serializers.serialize(
            object.fileUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'has_file';
    yield serializers.serialize(
      object.hasFile,
      specifiedType: const FullType(bool),
    );
    yield r'external_url';
    yield object.externalUrl == null
        ? null
        : serializers.serialize(
            object.externalUrl,
            specifiedType: const FullType.nullable(String),
          );
    if (object.fileType != null) {
      yield r'file_type';
      yield serializers.serialize(
        object.fileType,
        specifiedType: const FullType(String),
      );
    }
    if (object.createdAt != null) {
      yield r'created_at';
      yield serializers.serialize(
        object.createdAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.subjects != null) {
      yield r'subjects';
      yield serializers.serialize(
        object.subjects,
        specifiedType: const FullType(TeacherMaterialSubjectDto),
      );
    }
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.courseName != null) {
      yield r'course_name';
      yield serializers.serialize(
        object.courseName,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TeacherMaterialWithCourseResponseDto object, {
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
    required TeacherMaterialWithCourseResponseDtoBuilder result,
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
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'file_url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.fileUrl = valueDes;
          break;
        case r'has_file':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasFile = valueDes;
          break;
        case r'external_url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.externalUrl = valueDes;
          break;
        case r'file_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.fileType = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'subjects':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TeacherMaterialSubjectDto),
          ) as TeacherMaterialSubjectDto;
          result.subjects.replace(valueDes);
          break;
        case r'course_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseId = valueDes;
          break;
        case r'course_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TeacherMaterialWithCourseResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TeacherMaterialWithCourseResponseDtoBuilder();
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
