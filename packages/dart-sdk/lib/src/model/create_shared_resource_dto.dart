//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_shared_resource_dto.g.dart';

/// CreateSharedResourceDto
///
/// Properties:
/// * [title] - Resource title
/// * [resourceType] - Resource type (e.g. course_material, assessment)
/// * [description] - Free-text description
/// * [content] - Structured resource content
/// * [filePaths] - Storage object paths for attached files
/// * [tags] - Search tags
/// * [isPublished] - Publish immediately
/// * [schoolId] - Owning school
/// * [organizationId] - Owning organization
@BuiltValue()
abstract class CreateSharedResourceDto
    implements Built<CreateSharedResourceDto, CreateSharedResourceDtoBuilder> {
  /// Resource title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Resource type (e.g. course_material, assessment)
  @BuiltValueField(wireName: r'resource_type')
  String? get resourceType;

  /// Free-text description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Structured resource content
  @BuiltValueField(wireName: r'content')
  JsonObject? get content;

  /// Storage object paths for attached files
  @BuiltValueField(wireName: r'file_paths')
  BuiltList<String>? get filePaths;

  /// Search tags
  @BuiltValueField(wireName: r'tags')
  BuiltList<String>? get tags;

  /// Publish immediately
  @BuiltValueField(wireName: r'is_published')
  bool? get isPublished;

  /// Owning school
  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  /// Owning organization
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  CreateSharedResourceDto._();

  factory CreateSharedResourceDto([
    void updates(CreateSharedResourceDtoBuilder b),
  ]) = _$CreateSharedResourceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSharedResourceDtoBuilder b) =>
      b..isPublished = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSharedResourceDto> get serializer =>
      _$CreateSharedResourceDtoSerializer();
}

class _$CreateSharedResourceDtoSerializer
    implements PrimitiveSerializer<CreateSharedResourceDto> {
  @override
  final Iterable<Type> types = const [
    CreateSharedResourceDto,
    _$CreateSharedResourceDto,
  ];

  @override
  final String wireName = r'CreateSharedResourceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSharedResourceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.resourceType != null) {
      yield r'resource_type';
      yield serializers.serialize(
        object.resourceType,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.filePaths != null) {
      yield r'file_paths';
      yield serializers.serialize(
        object.filePaths,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.tags != null) {
      yield r'tags';
      yield serializers.serialize(
        object.tags,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.isPublished != null) {
      yield r'is_published';
      yield serializers.serialize(
        object.isPublished,
        specifiedType: const FullType(bool),
      );
    }
    if (object.schoolId != null) {
      yield r'school_id';
      yield serializers.serialize(
        object.schoolId,
        specifiedType: const FullType(String),
      );
    }
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSharedResourceDto object, {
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
    required CreateSharedResourceDtoBuilder result,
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
        case r'resource_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceType = valueDes;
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
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.content = valueDes;
          break;
        case r'file_paths':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.filePaths.replace(valueDes);
          break;
        case r'tags':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.tags.replace(valueDes);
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
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSharedResourceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSharedResourceDtoBuilder();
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
