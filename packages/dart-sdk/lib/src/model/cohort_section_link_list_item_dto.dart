//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_section_link_list_item_dto.g.dart';

/// CohortSectionLinkListItemDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [cohortVersionId]
/// * [classSectionId]
/// * [versionNo]
/// * [status]
/// * [draftedBy]
/// * [draftedAt]
/// * [publishedBy]
/// * [publishedAt]
/// * [cohortName]
/// * [classSectionName]
@BuiltValue()
abstract class CohortSectionLinkListItemDto
    implements
        Built<CohortSectionLinkListItemDto,
            CohortSectionLinkListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  CohortSectionLinkListItemDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  };

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'drafted_at')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'cohort_name')
  String? get cohortName;

  @BuiltValueField(wireName: r'class_section_name')
  String? get classSectionName;

  CohortSectionLinkListItemDto._();

  factory CohortSectionLinkListItemDto(
          [void updates(CohortSectionLinkListItemDtoBuilder b)]) =
      _$CohortSectionLinkListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortSectionLinkListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortSectionLinkListItemDto> get serializer =>
      _$CohortSectionLinkListItemDtoSerializer();
}

class _$CohortSectionLinkListItemDtoSerializer
    implements PrimitiveSerializer<CohortSectionLinkListItemDto> {
  @override
  final Iterable<Type> types = const [
    CohortSectionLinkListItemDto,
    _$CohortSectionLinkListItemDto
  ];

  @override
  final String wireName = r'CohortSectionLinkListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortSectionLinkListItemDto object, {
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
    yield r'cohort_version_id';
    yield serializers.serialize(
      object.cohortVersionId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CohortSectionLinkListItemDtoStatusEnum),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'drafted_at';
    yield serializers.serialize(
      object.draftedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_by';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'cohort_name';
    yield object.cohortName == null
        ? null
        : serializers.serialize(
            object.cohortName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_section_name';
    yield object.classSectionName == null
        ? null
        : serializers.serialize(
            object.classSectionName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortSectionLinkListItemDto object, {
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
    required CohortSectionLinkListItemDtoBuilder result,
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
        case r'cohort_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortVersionId = valueDes;
          break;
        case r'class_section_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classSectionId = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CohortSectionLinkListItemDtoStatusEnum),
          ) as CohortSectionLinkListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'drafted_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.draftedAt = valueDes;
          break;
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'cohort_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.cohortName = valueDes;
          break;
        case r'class_section_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.classSectionName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortSectionLinkListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortSectionLinkListItemDtoBuilder();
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

class CohortSectionLinkListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const CohortSectionLinkListItemDtoStatusEnum draft =
      _$cohortSectionLinkListItemDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const CohortSectionLinkListItemDtoStatusEnum published =
      _$cohortSectionLinkListItemDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const CohortSectionLinkListItemDtoStatusEnum superseded =
      _$cohortSectionLinkListItemDtoStatusEnum_superseded;

  static Serializer<CohortSectionLinkListItemDtoStatusEnum> get serializer =>
      _$cohortSectionLinkListItemDtoStatusEnumSerializer;

  const CohortSectionLinkListItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CohortSectionLinkListItemDtoStatusEnum> get values =>
      _$cohortSectionLinkListItemDtoStatusEnumValues;
  static CohortSectionLinkListItemDtoStatusEnum valueOf(String name) =>
      _$cohortSectionLinkListItemDtoStatusEnumValueOf(name);
}
