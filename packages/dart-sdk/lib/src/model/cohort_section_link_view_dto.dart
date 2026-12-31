//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_section_link_view_dto.g.dart';

/// CohortSectionLinkViewDto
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
@BuiltValue()
abstract class CohortSectionLinkViewDto
    implements
        Built<CohortSectionLinkViewDto, CohortSectionLinkViewDtoBuilder> {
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
  CohortSectionLinkViewDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  };

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'drafted_at')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  CohortSectionLinkViewDto._();

  factory CohortSectionLinkViewDto(
          [void updates(CohortSectionLinkViewDtoBuilder b)]) =
      _$CohortSectionLinkViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortSectionLinkViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortSectionLinkViewDto> get serializer =>
      _$CohortSectionLinkViewDtoSerializer();
}

class _$CohortSectionLinkViewDtoSerializer
    implements PrimitiveSerializer<CohortSectionLinkViewDto> {
  @override
  final Iterable<Type> types = const [
    CohortSectionLinkViewDto,
    _$CohortSectionLinkViewDto
  ];

  @override
  final String wireName = r'CohortSectionLinkViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortSectionLinkViewDto object, {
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
      specifiedType: const FullType(CohortSectionLinkViewDtoStatusEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortSectionLinkViewDto object, {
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
    required CohortSectionLinkViewDtoBuilder result,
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
            specifiedType: const FullType(CohortSectionLinkViewDtoStatusEnum),
          ) as CohortSectionLinkViewDtoStatusEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortSectionLinkViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortSectionLinkViewDtoBuilder();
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

class CohortSectionLinkViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const CohortSectionLinkViewDtoStatusEnum draft =
      _$cohortSectionLinkViewDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const CohortSectionLinkViewDtoStatusEnum published =
      _$cohortSectionLinkViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const CohortSectionLinkViewDtoStatusEnum superseded =
      _$cohortSectionLinkViewDtoStatusEnum_superseded;

  static Serializer<CohortSectionLinkViewDtoStatusEnum> get serializer =>
      _$cohortSectionLinkViewDtoStatusEnumSerializer;

  const CohortSectionLinkViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CohortSectionLinkViewDtoStatusEnum> get values =>
      _$cohortSectionLinkViewDtoStatusEnumValues;
  static CohortSectionLinkViewDtoStatusEnum valueOf(String name) =>
      _$cohortSectionLinkViewDtoStatusEnumValueOf(name);
}
