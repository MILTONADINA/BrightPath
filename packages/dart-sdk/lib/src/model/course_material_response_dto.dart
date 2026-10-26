//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_material_response_dto.g.dart';

/// CourseMaterialResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [courseId]
/// * [subjectId]
/// * [classId]
/// * [materialType]
/// * [title]
/// * [description]
/// * [fileUrl] - Always null: download through GET /lms/materials/{id}/download
/// * [hasFile] - A stored file exists for this material
/// * [externalUrl]
/// * [fileSizeBytes]
/// * [durationSeconds]
/// * [uploadedBy]
/// * [visibility]
/// * [displayOrder]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class CourseMaterialResponseDto
    implements
        Built<CourseMaterialResponseDto, CourseMaterialResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'material_type')
  String get materialType;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Always null: download through GET /lms/materials/{id}/download
  @BuiltValueField(wireName: r'file_url')
  String? get fileUrl;

  /// A stored file exists for this material
  @BuiltValueField(wireName: r'has_file')
  bool get hasFile;

  @BuiltValueField(wireName: r'external_url')
  String? get externalUrl;

  @BuiltValueField(wireName: r'file_size_bytes')
  num? get fileSizeBytes;

  @BuiltValueField(wireName: r'duration_seconds')
  num? get durationSeconds;

  @BuiltValueField(wireName: r'uploaded_by')
  String get uploadedBy;

  @BuiltValueField(wireName: r'visibility')
  CourseMaterialResponseDtoVisibilityEnum? get visibility;
  // enum visibilityEnum {  public,  students_only,  draft,  };

  @BuiltValueField(wireName: r'display_order')
  num? get displayOrder;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  CourseMaterialResponseDto._();

  factory CourseMaterialResponseDto([
    void updates(CourseMaterialResponseDtoBuilder b),
  ]) = _$CourseMaterialResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseMaterialResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseMaterialResponseDto> get serializer =>
      _$CourseMaterialResponseDtoSerializer();
}

class _$CourseMaterialResponseDtoSerializer
    implements PrimitiveSerializer<CourseMaterialResponseDto> {
  @override
  final Iterable<Type> types = const [
    CourseMaterialResponseDto,
    _$CourseMaterialResponseDto,
  ];

  @override
  final String wireName = r'CourseMaterialResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseMaterialResponseDto object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'material_type';
    yield serializers.serialize(
      object.materialType,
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
        specifiedType: const FullType.nullable(String),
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
    if (object.externalUrl != null) {
      yield r'external_url';
      yield serializers.serialize(
        object.externalUrl,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.fileSizeBytes != null) {
      yield r'file_size_bytes';
      yield serializers.serialize(
        object.fileSizeBytes,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.durationSeconds != null) {
      yield r'duration_seconds';
      yield serializers.serialize(
        object.durationSeconds,
        specifiedType: const FullType.nullable(num),
      );
    }
    yield r'uploaded_by';
    yield serializers.serialize(
      object.uploadedBy,
      specifiedType: const FullType(String),
    );
    if (object.visibility != null) {
      yield r'visibility';
      yield serializers.serialize(
        object.visibility,
        specifiedType: const FullType(CourseMaterialResponseDtoVisibilityEnum),
      );
    }
    if (object.displayOrder != null) {
      yield r'display_order';
      yield serializers.serialize(
        object.displayOrder,
        specifiedType: const FullType.nullable(num),
      );
    }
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
    CourseMaterialResponseDto object, {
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
    required CourseMaterialResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'course_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.courseId = valueDes;
          break;
        case r'subject_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.subjectId = valueDes;
          break;
        case r'class_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.classId = valueDes;
          break;
        case r'material_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.materialType = valueDes;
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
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
        case r'file_size_bytes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.fileSizeBytes = valueDes;
          break;
        case r'duration_seconds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.durationSeconds = valueDes;
          break;
        case r'uploaded_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.uploadedBy = valueDes;
          break;
        case r'visibility':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              CourseMaterialResponseDtoVisibilityEnum,
            ),
          ) as CourseMaterialResponseDtoVisibilityEnum;
          result.visibility = valueDes;
          break;
        case r'display_order':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.displayOrder = valueDes;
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
  CourseMaterialResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseMaterialResponseDtoBuilder();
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

class CourseMaterialResponseDtoVisibilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'public')
  static const CourseMaterialResponseDtoVisibilityEnum public =
      _$courseMaterialResponseDtoVisibilityEnum_public;
  @BuiltValueEnumConst(wireName: r'students_only')
  static const CourseMaterialResponseDtoVisibilityEnum studentsOnly =
      _$courseMaterialResponseDtoVisibilityEnum_studentsOnly;
  @BuiltValueEnumConst(wireName: r'draft')
  static const CourseMaterialResponseDtoVisibilityEnum draft =
      _$courseMaterialResponseDtoVisibilityEnum_draft;

  static Serializer<CourseMaterialResponseDtoVisibilityEnum> get serializer =>
      _$courseMaterialResponseDtoVisibilityEnumSerializer;

  const CourseMaterialResponseDtoVisibilityEnum._(String name) : super(name);

  static BuiltSet<CourseMaterialResponseDtoVisibilityEnum> get values =>
      _$courseMaterialResponseDtoVisibilityEnumValues;
  static CourseMaterialResponseDtoVisibilityEnum valueOf(String name) =>
      _$courseMaterialResponseDtoVisibilityEnumValueOf(name);
}
