//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_document_dto.g.dart';

/// UpdateDocumentDto
///
/// Properties:
/// * [title]
/// * [description]
/// * [documentType]
/// * [folder] - Accepted for contract parity; not persisted (no column).
/// * [tags] - Accepted for contract parity; not persisted (no column).
/// * [isPublic]
/// * [accessLevel]
@BuiltValue()
abstract class UpdateDocumentDto
    implements Built<UpdateDocumentDto, UpdateDocumentDtoBuilder> {
  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'document_type')
  String? get documentType;

  /// Accepted for contract parity; not persisted (no column).
  @BuiltValueField(wireName: r'folder')
  String? get folder;

  /// Accepted for contract parity; not persisted (no column).
  @BuiltValueField(wireName: r'tags')
  BuiltList<String>? get tags;

  @BuiltValueField(wireName: r'is_public')
  bool? get isPublic;

  @BuiltValueField(wireName: r'access_level')
  UpdateDocumentDtoAccessLevelEnum? get accessLevel;
  // enum accessLevelEnum {  public,  staff,  staff_only,  specific_users,  owner_only,  confidential,  admin_only,  };

  UpdateDocumentDto._();

  factory UpdateDocumentDto([void updates(UpdateDocumentDtoBuilder b)]) =
      _$UpdateDocumentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateDocumentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateDocumentDto> get serializer =>
      _$UpdateDocumentDtoSerializer();
}

class _$UpdateDocumentDtoSerializer
    implements PrimitiveSerializer<UpdateDocumentDto> {
  @override
  final Iterable<Type> types = const [UpdateDocumentDto, _$UpdateDocumentDto];

  @override
  final String wireName = r'UpdateDocumentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateDocumentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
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
    if (object.documentType != null) {
      yield r'document_type';
      yield serializers.serialize(
        object.documentType,
        specifiedType: const FullType(String),
      );
    }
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
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.isPublic != null) {
      yield r'is_public';
      yield serializers.serialize(
        object.isPublic,
        specifiedType: const FullType(bool),
      );
    }
    if (object.accessLevel != null) {
      yield r'access_level';
      yield serializers.serialize(
        object.accessLevel,
        specifiedType: const FullType(UpdateDocumentDtoAccessLevelEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateDocumentDto object, {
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
    required UpdateDocumentDtoBuilder result,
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.tags.replace(valueDes);
          break;
        case r'is_public':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPublic = valueDes;
          break;
        case r'access_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateDocumentDtoAccessLevelEnum,
                    ),
                  )
                  as UpdateDocumentDtoAccessLevelEnum;
          result.accessLevel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateDocumentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateDocumentDtoBuilder();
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

class UpdateDocumentDtoAccessLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'public')
  static const UpdateDocumentDtoAccessLevelEnum public =
      _$updateDocumentDtoAccessLevelEnum_public;
  @BuiltValueEnumConst(wireName: r'staff')
  static const UpdateDocumentDtoAccessLevelEnum staff =
      _$updateDocumentDtoAccessLevelEnum_staff;
  @BuiltValueEnumConst(wireName: r'staff_only')
  static const UpdateDocumentDtoAccessLevelEnum staffOnly =
      _$updateDocumentDtoAccessLevelEnum_staffOnly;
  @BuiltValueEnumConst(wireName: r'specific_users')
  static const UpdateDocumentDtoAccessLevelEnum specificUsers =
      _$updateDocumentDtoAccessLevelEnum_specificUsers;
  @BuiltValueEnumConst(wireName: r'owner_only')
  static const UpdateDocumentDtoAccessLevelEnum ownerOnly =
      _$updateDocumentDtoAccessLevelEnum_ownerOnly;
  @BuiltValueEnumConst(wireName: r'confidential')
  static const UpdateDocumentDtoAccessLevelEnum confidential =
      _$updateDocumentDtoAccessLevelEnum_confidential;
  @BuiltValueEnumConst(wireName: r'admin_only')
  static const UpdateDocumentDtoAccessLevelEnum adminOnly =
      _$updateDocumentDtoAccessLevelEnum_adminOnly;

  static Serializer<UpdateDocumentDtoAccessLevelEnum> get serializer =>
      _$updateDocumentDtoAccessLevelEnumSerializer;

  const UpdateDocumentDtoAccessLevelEnum._(String name) : super(name);

  static BuiltSet<UpdateDocumentDtoAccessLevelEnum> get values =>
      _$updateDocumentDtoAccessLevelEnumValues;
  static UpdateDocumentDtoAccessLevelEnum valueOf(String name) =>
      _$updateDocumentDtoAccessLevelEnumValueOf(name);
}
