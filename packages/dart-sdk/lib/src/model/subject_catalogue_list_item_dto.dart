//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subject_catalogue_list_item_dto.g.dart';

/// SubjectCatalogueListItemDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [subjectCode]
/// * [isCore]
/// * [baseVersion]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
/// * [publishedVersion]
@BuiltValue()
abstract class SubjectCatalogueListItemDto
    implements
        Built<SubjectCatalogueListItemDto, SubjectCatalogueListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_code')
  String get subjectCode;

  @BuiltValueField(wireName: r'is_core')
  bool get isCore;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'published_version')
  num? get publishedVersion;

  SubjectCatalogueListItemDto._();

  factory SubjectCatalogueListItemDto(
          [void updates(SubjectCatalogueListItemDtoBuilder b)]) =
      _$SubjectCatalogueListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubjectCatalogueListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubjectCatalogueListItemDto> get serializer =>
      _$SubjectCatalogueListItemDtoSerializer();
}

class _$SubjectCatalogueListItemDtoSerializer
    implements PrimitiveSerializer<SubjectCatalogueListItemDto> {
  @override
  final Iterable<Type> types = const [
    SubjectCatalogueListItemDto,
    _$SubjectCatalogueListItemDto
  ];

  @override
  final String wireName = r'SubjectCatalogueListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubjectCatalogueListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_code';
    yield serializers.serialize(
      object.subjectCode,
      specifiedType: const FullType(String),
    );
    yield r'is_core';
    yield serializers.serialize(
      object.isCore,
      specifiedType: const FullType(bool),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_version';
    yield object.publishedVersion == null
        ? null
        : serializers.serialize(
            object.publishedVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubjectCatalogueListItemDto object, {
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
    required SubjectCatalogueListItemDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'subject_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectCode = valueDes;
          break;
        case r'is_core':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isCore = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'published_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.publishedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubjectCatalogueListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubjectCatalogueListItemDtoBuilder();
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
