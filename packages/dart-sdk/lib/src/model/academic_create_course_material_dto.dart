//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_create_course_material_dto.g.dart';

/// AcademicCreateCourseMaterialDto
///
/// Properties:
/// * [title] - Material title
/// * [description] - Material description
/// * [courseId] - Course identifier
/// * [subjectId] - Subject identifier
/// * [classId] - Class identifier
/// * [category] - Material category / type (e.g. document, video, link)
/// * [filePath] - Deprecated and always refused with 400: Storage keys are server-minted. Send the bytes as the multipart `file` part instead.
/// * [externalUrl] - External URL (for link materials)
/// * [fileName] - Original file name
/// * [fileType] - File MIME type
/// * [fileSize] - File size in bytes. Ignored when a multipart `file` is sent: the server measures it.
/// * [isPublished] - Whether the material is published to students
@BuiltValue()
abstract class AcademicCreateCourseMaterialDto
    implements
        Built<
          AcademicCreateCourseMaterialDto,
          AcademicCreateCourseMaterialDtoBuilder
        > {
  /// Material title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Material description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Course identifier
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  /// Subject identifier
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// Class identifier
  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  /// Material category / type (e.g. document, video, link)
  @BuiltValueField(wireName: r'category')
  JsonObject? get category;

  /// Deprecated and always refused with 400: Storage keys are server-minted. Send the bytes as the multipart `file` part instead.
  @Deprecated('filePath has been deprecated')
  @BuiltValueField(wireName: r'file_path')
  String? get filePath;

  /// External URL (for link materials)
  @BuiltValueField(wireName: r'external_url')
  String? get externalUrl;

  /// Original file name
  @BuiltValueField(wireName: r'file_name')
  String? get fileName;

  /// File MIME type
  @BuiltValueField(wireName: r'file_type')
  String? get fileType;

  /// File size in bytes. Ignored when a multipart `file` is sent: the server measures it.
  @BuiltValueField(wireName: r'file_size')
  num? get fileSize;

  /// Whether the material is published to students
  @BuiltValueField(wireName: r'is_published')
  bool? get isPublished;

  AcademicCreateCourseMaterialDto._();

  factory AcademicCreateCourseMaterialDto([
    void updates(AcademicCreateCourseMaterialDtoBuilder b),
  ]) = _$AcademicCreateCourseMaterialDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicCreateCourseMaterialDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicCreateCourseMaterialDto> get serializer =>
      _$AcademicCreateCourseMaterialDtoSerializer();
}

class _$AcademicCreateCourseMaterialDtoSerializer
    implements PrimitiveSerializer<AcademicCreateCourseMaterialDto> {
  @override
  final Iterable<Type> types = const [
    AcademicCreateCourseMaterialDto,
    _$AcademicCreateCourseMaterialDto,
  ];

  @override
  final String wireName = r'AcademicCreateCourseMaterialDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicCreateCourseMaterialDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.filePath != null) {
      yield r'file_path';
      yield serializers.serialize(
        object.filePath,
        specifiedType: const FullType(String),
      );
    }
    if (object.externalUrl != null) {
      yield r'external_url';
      yield serializers.serialize(
        object.externalUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.fileName != null) {
      yield r'file_name';
      yield serializers.serialize(
        object.fileName,
        specifiedType: const FullType(String),
      );
    }
    if (object.fileType != null) {
      yield r'file_type';
      yield serializers.serialize(
        object.fileType,
        specifiedType: const FullType(String),
      );
    }
    if (object.fileSize != null) {
      yield r'file_size';
      yield serializers.serialize(
        object.fileSize,
        specifiedType: const FullType(num),
      );
    }
    if (object.isPublished != null) {
      yield r'is_published';
      yield serializers.serialize(
        object.isPublished,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicCreateCourseMaterialDto object, {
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
    required AcademicCreateCourseMaterialDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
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
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.category = valueDes;
          break;
        case r'file_path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.filePath = valueDes;
          break;
        case r'external_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalUrl = valueDes;
          break;
        case r'file_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileName = valueDes;
          break;
        case r'file_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileType = valueDes;
          break;
        case r'file_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.fileSize = valueDes;
          break;
        case r'is_published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPublished = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicCreateCourseMaterialDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicCreateCourseMaterialDtoBuilder();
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
