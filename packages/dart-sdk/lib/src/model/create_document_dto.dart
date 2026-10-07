//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_document_dto.g.dart';

/// CreateDocumentDto
///
/// Properties:
/// * [fileId] - Opaque id of the caller's own confirmed `document` upload. It must be usable; FILE.NOT_READY (409) is retryable, FILE.REJECTED (422) final.
/// * [title]
/// * [description]
/// * [documentType]
/// * [folder] - Accepted for parity; not persisted (no column).
/// * [tags] - JSON string array; accepted for parity, not persisted.
/// * [isPublic] - 'true' | 'false'
/// * [accessLevel]
/// * [relatedEntityType]
/// * [relatedEntityId]
/// * [organizationId] - Accepted for parity; not persisted (no column).
@BuiltValue()
abstract class CreateDocumentDto
    implements Built<CreateDocumentDto, CreateDocumentDtoBuilder> {
  /// Opaque id of the caller's own confirmed `document` upload. It must be usable; FILE.NOT_READY (409) is retryable, FILE.REJECTED (422) final.
  @BuiltValueField(wireName: r'file_id')
  String get fileId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'document_type')
  String get documentType;

  /// Accepted for parity; not persisted (no column).
  @BuiltValueField(wireName: r'folder')
  String? get folder;

  /// JSON string array; accepted for parity, not persisted.
  @BuiltValueField(wireName: r'tags')
  String? get tags;

  /// 'true' | 'false'
  @BuiltValueField(wireName: r'is_public')
  String? get isPublic;

  @BuiltValueField(wireName: r'access_level')
  CreateDocumentDtoAccessLevelEnum? get accessLevel;
  // enum accessLevelEnum {  public,  staff,  staff_only,  specific_users,  owner_only,  confidential,  admin_only,  };

  @BuiltValueField(wireName: r'related_entity_type')
  String? get relatedEntityType;

  @BuiltValueField(wireName: r'related_entity_id')
  String? get relatedEntityId;

  /// Accepted for parity; not persisted (no column).
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  CreateDocumentDto._();

  factory CreateDocumentDto([void updates(CreateDocumentDtoBuilder b)]) =
      _$CreateDocumentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateDocumentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateDocumentDto> get serializer =>
      _$CreateDocumentDtoSerializer();
}

class _$CreateDocumentDtoSerializer
    implements PrimitiveSerializer<CreateDocumentDto> {
  @override
  final Iterable<Type> types = const [CreateDocumentDto, _$CreateDocumentDto];

  @override
  final String wireName = r'CreateDocumentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateDocumentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'file_id';
    yield serializers.serialize(
      object.fileId,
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
    yield r'document_type';
    yield serializers.serialize(
      object.documentType,
      specifiedType: const FullType(String),
    );
    if (object.folder != null) {
      yield r'folder';
      yield serializers.serialize(
        object.folder,
        specifiedType: const FullType(String),
      );
    }
    if (object.tags != null) {
      yield r'tags';
      yield serializers.serialize(
        object.tags,
        specifiedType: const FullType(String),
      );
    }
    if (object.isPublic != null) {
      yield r'is_public';
      yield serializers.serialize(
        object.isPublic,
        specifiedType: const FullType(String),
      );
    }
    if (object.accessLevel != null) {
      yield r'access_level';
      yield serializers.serialize(
        object.accessLevel,
        specifiedType: const FullType(CreateDocumentDtoAccessLevelEnum),
      );
    }
    if (object.relatedEntityType != null) {
      yield r'related_entity_type';
      yield serializers.serialize(
        object.relatedEntityType,
        specifiedType: const FullType(String),
      );
    }
    if (object.relatedEntityId != null) {
      yield r'related_entity_id';
      yield serializers.serialize(
        object.relatedEntityId,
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
    CreateDocumentDto object, {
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
    required CreateDocumentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'file_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileId = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'document_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.documentType = valueDes;
          break;
        case r'folder':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.folder = valueDes;
          break;
        case r'tags':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tags = valueDes;
          break;
        case r'is_public':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.isPublic = valueDes;
          break;
        case r'access_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateDocumentDtoAccessLevelEnum,
                    ),
                  )
                  as CreateDocumentDtoAccessLevelEnum;
          result.accessLevel = valueDes;
          break;
        case r'related_entity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relatedEntityType = valueDes;
          break;
        case r'related_entity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relatedEntityId = valueDes;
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
  CreateDocumentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateDocumentDtoBuilder();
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

class CreateDocumentDtoAccessLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'public')
  static const CreateDocumentDtoAccessLevelEnum public =
      _$createDocumentDtoAccessLevelEnum_public;
  @BuiltValueEnumConst(wireName: r'staff')
  static const CreateDocumentDtoAccessLevelEnum staff =
      _$createDocumentDtoAccessLevelEnum_staff;
  @BuiltValueEnumConst(wireName: r'staff_only')
  static const CreateDocumentDtoAccessLevelEnum staffOnly =
      _$createDocumentDtoAccessLevelEnum_staffOnly;
  @BuiltValueEnumConst(wireName: r'specific_users')
  static const CreateDocumentDtoAccessLevelEnum specificUsers =
      _$createDocumentDtoAccessLevelEnum_specificUsers;
  @BuiltValueEnumConst(wireName: r'owner_only')
  static const CreateDocumentDtoAccessLevelEnum ownerOnly =
      _$createDocumentDtoAccessLevelEnum_ownerOnly;
  @BuiltValueEnumConst(wireName: r'confidential')
  static const CreateDocumentDtoAccessLevelEnum confidential =
      _$createDocumentDtoAccessLevelEnum_confidential;
  @BuiltValueEnumConst(wireName: r'admin_only')
  static const CreateDocumentDtoAccessLevelEnum adminOnly =
      _$createDocumentDtoAccessLevelEnum_adminOnly;

  static Serializer<CreateDocumentDtoAccessLevelEnum> get serializer =>
      _$createDocumentDtoAccessLevelEnumSerializer;

  const CreateDocumentDtoAccessLevelEnum._(String name) : super(name);

  static BuiltSet<CreateDocumentDtoAccessLevelEnum> get values =>
      _$createDocumentDtoAccessLevelEnumValues;
  static CreateDocumentDtoAccessLevelEnum valueOf(String name) =>
      _$createDocumentDtoAccessLevelEnumValueOf(name);
}
