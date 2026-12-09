//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_material_course_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_detailed_row_dto.g.dart';

/// LmsMaterialDetailedRowDto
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
/// * [fileUrl]
/// * [externalUrl]
/// * [fileSizeBytes]
/// * [durationSeconds]
/// * [uploadedBy]
/// * [visibility]
/// * [displayOrder]
/// * [createdAt]
/// * [updatedAt]
/// * [courses]
/// * [category]
/// * [publicationState]
/// * [externalResourceState] - unavailable: the approved destination failed its check; the approved alternative is offered.
/// * [alternativeUrl]
@BuiltValue()
abstract class LmsMaterialDetailedRowDto
    implements
        Built<LmsMaterialDetailedRowDto, LmsMaterialDetailedRowDtoBuilder> {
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

  @BuiltValueField(wireName: r'file_url')
  String? get fileUrl;

  @BuiltValueField(wireName: r'external_url')
  String? get externalUrl;

  @BuiltValueField(wireName: r'file_size_bytes')
  num? get fileSizeBytes;

  @BuiltValueField(wireName: r'duration_seconds')
  num? get durationSeconds;

  @BuiltValueField(wireName: r'uploaded_by')
  String get uploadedBy;

  @BuiltValueField(wireName: r'visibility')
  String? get visibility;

  @BuiltValueField(wireName: r'display_order')
  num? get displayOrder;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'courses')
  LmsMaterialCourseRefDto? get courses;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'publication_state')
  LmsMaterialDetailedRowDtoPublicationStateEnum get publicationState;
  // enum publicationStateEnum {  draft,  reviewed,  published,  withdrawn,  };

  /// unavailable: the approved destination failed its check; the approved alternative is offered.
  @BuiltValueField(wireName: r'external_resource_state')
  LmsMaterialDetailedRowDtoExternalResourceStateEnum get externalResourceState;
  // enum externalResourceStateEnum {  available,  unavailable,  none,  };

  @BuiltValueField(wireName: r'alternative_url')
  String? get alternativeUrl;

  LmsMaterialDetailedRowDto._();

  factory LmsMaterialDetailedRowDto([
    void updates(LmsMaterialDetailedRowDtoBuilder b),
  ]) = _$LmsMaterialDetailedRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialDetailedRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialDetailedRowDto> get serializer =>
      _$LmsMaterialDetailedRowDtoSerializer();
}

class _$LmsMaterialDetailedRowDtoSerializer
    implements PrimitiveSerializer<LmsMaterialDetailedRowDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialDetailedRowDto,
    _$LmsMaterialDetailedRowDto,
  ];

  @override
  final String wireName = r'LmsMaterialDetailedRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialDetailedRowDto object, {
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
    yield r'course_id';
    yield object.courseId == null
        ? null
        : serializers.serialize(
            object.courseId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'subject_id';
    yield object.subjectId == null
        ? null
        : serializers.serialize(
            object.subjectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_id';
    yield object.classId == null
        ? null
        : serializers.serialize(
            object.classId,
            specifiedType: const FullType.nullable(String),
          );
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
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'file_url';
    yield object.fileUrl == null
        ? null
        : serializers.serialize(
            object.fileUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'external_url';
    yield object.externalUrl == null
        ? null
        : serializers.serialize(
            object.externalUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'file_size_bytes';
    yield object.fileSizeBytes == null
        ? null
        : serializers.serialize(
            object.fileSizeBytes,
            specifiedType: const FullType.nullable(num),
          );
    yield r'duration_seconds';
    yield object.durationSeconds == null
        ? null
        : serializers.serialize(
            object.durationSeconds,
            specifiedType: const FullType.nullable(num),
          );
    yield r'uploaded_by';
    yield serializers.serialize(
      object.uploadedBy,
      specifiedType: const FullType(String),
    );
    yield r'visibility';
    yield object.visibility == null
        ? null
        : serializers.serialize(
            object.visibility,
            specifiedType: const FullType.nullable(String),
          );
    yield r'display_order';
    yield object.displayOrder == null
        ? null
        : serializers.serialize(
            object.displayOrder,
            specifiedType: const FullType.nullable(num),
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
    yield r'courses';
    yield object.courses == null
        ? null
        : serializers.serialize(
            object.courses,
            specifiedType: const FullType.nullable(LmsMaterialCourseRefDto),
          );
    yield r'category';
    yield object.category == null
        ? null
        : serializers.serialize(
            object.category,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publication_state';
    yield serializers.serialize(
      object.publicationState,
      specifiedType: const FullType(
        LmsMaterialDetailedRowDtoPublicationStateEnum,
      ),
    );
    yield r'external_resource_state';
    yield serializers.serialize(
      object.externalResourceState,
      specifiedType: const FullType(
        LmsMaterialDetailedRowDtoExternalResourceStateEnum,
      ),
    );
    yield r'alternative_url';
    yield object.alternativeUrl == null
        ? null
        : serializers.serialize(
            object.alternativeUrl,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialDetailedRowDto object, {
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
    required LmsMaterialDetailedRowDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.courseId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classId = valueDes;
          break;
        case r'material_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.materialType = valueDes;
          break;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'file_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fileUrl = valueDes;
          break;
        case r'external_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.externalUrl = valueDes;
          break;
        case r'file_size_bytes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.fileSizeBytes = valueDes;
          break;
        case r'duration_seconds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.durationSeconds = valueDes;
          break;
        case r'uploaded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.uploadedBy = valueDes;
          break;
        case r'visibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.visibility = valueDes;
          break;
        case r'display_order':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.displayOrder = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'courses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsMaterialCourseRefDto,
                    ),
                  )
                  as LmsMaterialCourseRefDto?;
          if (valueDes == null) continue;
          result.courses.replace(valueDes);
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.category = valueDes;
          break;
        case r'publication_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsMaterialDetailedRowDtoPublicationStateEnum,
                    ),
                  )
                  as LmsMaterialDetailedRowDtoPublicationStateEnum;
          result.publicationState = valueDes;
          break;
        case r'external_resource_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsMaterialDetailedRowDtoExternalResourceStateEnum,
                    ),
                  )
                  as LmsMaterialDetailedRowDtoExternalResourceStateEnum;
          result.externalResourceState = valueDes;
          break;
        case r'alternative_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.alternativeUrl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMaterialDetailedRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialDetailedRowDtoBuilder();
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

class LmsMaterialDetailedRowDtoPublicationStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsMaterialDetailedRowDtoPublicationStateEnum draft =
      _$lmsMaterialDetailedRowDtoPublicationStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const LmsMaterialDetailedRowDtoPublicationStateEnum reviewed =
      _$lmsMaterialDetailedRowDtoPublicationStateEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'published')
  static const LmsMaterialDetailedRowDtoPublicationStateEnum published =
      _$lmsMaterialDetailedRowDtoPublicationStateEnum_published;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const LmsMaterialDetailedRowDtoPublicationStateEnum withdrawn =
      _$lmsMaterialDetailedRowDtoPublicationStateEnum_withdrawn;

  static Serializer<LmsMaterialDetailedRowDtoPublicationStateEnum>
  get serializer => _$lmsMaterialDetailedRowDtoPublicationStateEnumSerializer;

  const LmsMaterialDetailedRowDtoPublicationStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsMaterialDetailedRowDtoPublicationStateEnum> get values =>
      _$lmsMaterialDetailedRowDtoPublicationStateEnumValues;
  static LmsMaterialDetailedRowDtoPublicationStateEnum valueOf(String name) =>
      _$lmsMaterialDetailedRowDtoPublicationStateEnumValueOf(name);
}

class LmsMaterialDetailedRowDtoExternalResourceStateEnum extends EnumClass {
  /// unavailable: the approved destination failed its check; the approved alternative is offered.
  @BuiltValueEnumConst(wireName: r'available')
  static const LmsMaterialDetailedRowDtoExternalResourceStateEnum available =
      _$lmsMaterialDetailedRowDtoExternalResourceStateEnum_available;

  /// unavailable: the approved destination failed its check; the approved alternative is offered.
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const LmsMaterialDetailedRowDtoExternalResourceStateEnum unavailable =
      _$lmsMaterialDetailedRowDtoExternalResourceStateEnum_unavailable;

  /// unavailable: the approved destination failed its check; the approved alternative is offered.
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsMaterialDetailedRowDtoExternalResourceStateEnum none =
      _$lmsMaterialDetailedRowDtoExternalResourceStateEnum_none;

  static Serializer<LmsMaterialDetailedRowDtoExternalResourceStateEnum>
  get serializer =>
      _$lmsMaterialDetailedRowDtoExternalResourceStateEnumSerializer;

  const LmsMaterialDetailedRowDtoExternalResourceStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsMaterialDetailedRowDtoExternalResourceStateEnum>
  get values => _$lmsMaterialDetailedRowDtoExternalResourceStateEnumValues;
  static LmsMaterialDetailedRowDtoExternalResourceStateEnum valueOf(
    String name,
  ) => _$lmsMaterialDetailedRowDtoExternalResourceStateEnumValueOf(name);
}
