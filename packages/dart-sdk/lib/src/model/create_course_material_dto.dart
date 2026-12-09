//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_course_material_dto.g.dart';

/// CreateCourseMaterialDto
///
/// Properties:
/// * [title]
/// * [description]
/// * [descriptionLocale] - Language of the description (must be an approved locale).
/// * [category] - A category from the school's approved content policy.
/// * [intentId] - Optional client intent id: a retry with the same id returns the original outcome.
/// * [materialType]
/// * [fileUrl]
/// * [externalUrl]
/// * [courseId]
/// * [subjectId]
/// * [classId]
/// * [fileSizeBytes]
/// * [durationSeconds]
/// * [displayOrder]
/// * [organizationId]
/// * [uploadedBy]
@BuiltValue()
abstract class CreateCourseMaterialDto
    implements Built<CreateCourseMaterialDto, CreateCourseMaterialDtoBuilder> {
  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Language of the description (must be an approved locale).
  @BuiltValueField(wireName: r'description_locale')
  String? get descriptionLocale;

  /// A category from the school's approved content policy.
  @BuiltValueField(wireName: r'category')
  String get category;

  /// Optional client intent id: a retry with the same id returns the original outcome.
  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  @BuiltValueField(wireName: r'material_type')
  CreateCourseMaterialDtoMaterialTypeEnum get materialType;
  // enum materialTypeEnum {  document,  video,  audio,  link,  image,  other,  };

  @BuiltValueField(wireName: r'file_url')
  String? get fileUrl;

  @BuiltValueField(wireName: r'external_url')
  String? get externalUrl;

  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'file_size_bytes')
  num? get fileSizeBytes;

  @BuiltValueField(wireName: r'duration_seconds')
  num? get durationSeconds;

  @BuiltValueField(wireName: r'display_order')
  num? get displayOrder;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'uploaded_by')
  String? get uploadedBy;

  CreateCourseMaterialDto._();

  factory CreateCourseMaterialDto([
    void updates(CreateCourseMaterialDtoBuilder b),
  ]) = _$CreateCourseMaterialDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCourseMaterialDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCourseMaterialDto> get serializer =>
      _$CreateCourseMaterialDtoSerializer();
}

class _$CreateCourseMaterialDtoSerializer
    implements PrimitiveSerializer<CreateCourseMaterialDto> {
  @override
  final Iterable<Type> types = const [
    CreateCourseMaterialDto,
    _$CreateCourseMaterialDto,
  ];

  @override
  final String wireName = r'CreateCourseMaterialDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCourseMaterialDto object, {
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
    if (object.descriptionLocale != null) {
      yield r'description_locale';
      yield serializers.serialize(
        object.descriptionLocale,
        specifiedType: const FullType(String),
      );
    }
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'material_type';
    yield serializers.serialize(
      object.materialType,
      specifiedType: const FullType(CreateCourseMaterialDtoMaterialTypeEnum),
    );
    if (object.fileUrl != null) {
      yield r'file_url';
      yield serializers.serialize(
        object.fileUrl,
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
    if (object.fileSizeBytes != null) {
      yield r'file_size_bytes';
      yield serializers.serialize(
        object.fileSizeBytes,
        specifiedType: const FullType(num),
      );
    }
    if (object.durationSeconds != null) {
      yield r'duration_seconds';
      yield serializers.serialize(
        object.durationSeconds,
        specifiedType: const FullType(num),
      );
    }
    if (object.displayOrder != null) {
      yield r'display_order';
      yield serializers.serialize(
        object.displayOrder,
        specifiedType: const FullType(num),
      );
    }
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.uploadedBy != null) {
      yield r'uploaded_by';
      yield serializers.serialize(
        object.uploadedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCourseMaterialDto object, {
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
    required CreateCourseMaterialDtoBuilder result,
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
        case r'description_locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.descriptionLocale = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'material_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateCourseMaterialDtoMaterialTypeEnum,
                    ),
                  )
                  as CreateCourseMaterialDtoMaterialTypeEnum;
          result.materialType = valueDes;
          break;
        case r'file_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileUrl = valueDes;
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
        case r'file_size_bytes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.fileSizeBytes = valueDes;
          break;
        case r'duration_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationSeconds = valueDes;
          break;
        case r'display_order':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.displayOrder = valueDes;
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
        case r'uploaded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.uploadedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCourseMaterialDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCourseMaterialDtoBuilder();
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

class CreateCourseMaterialDtoMaterialTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'document')
  static const CreateCourseMaterialDtoMaterialTypeEnum document =
      _$createCourseMaterialDtoMaterialTypeEnum_document;
  @BuiltValueEnumConst(wireName: r'video')
  static const CreateCourseMaterialDtoMaterialTypeEnum video =
      _$createCourseMaterialDtoMaterialTypeEnum_video;
  @BuiltValueEnumConst(wireName: r'audio')
  static const CreateCourseMaterialDtoMaterialTypeEnum audio =
      _$createCourseMaterialDtoMaterialTypeEnum_audio;
  @BuiltValueEnumConst(wireName: r'link')
  static const CreateCourseMaterialDtoMaterialTypeEnum link =
      _$createCourseMaterialDtoMaterialTypeEnum_link;
  @BuiltValueEnumConst(wireName: r'image')
  static const CreateCourseMaterialDtoMaterialTypeEnum image =
      _$createCourseMaterialDtoMaterialTypeEnum_image;
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateCourseMaterialDtoMaterialTypeEnum other =
      _$createCourseMaterialDtoMaterialTypeEnum_other;

  static Serializer<CreateCourseMaterialDtoMaterialTypeEnum> get serializer =>
      _$createCourseMaterialDtoMaterialTypeEnumSerializer;

  const CreateCourseMaterialDtoMaterialTypeEnum._(String name) : super(name);

  static BuiltSet<CreateCourseMaterialDtoMaterialTypeEnum> get values =>
      _$createCourseMaterialDtoMaterialTypeEnumValues;
  static CreateCourseMaterialDtoMaterialTypeEnum valueOf(String name) =>
      _$createCourseMaterialDtoMaterialTypeEnumValueOf(name);
}
