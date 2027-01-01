//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_published_taxonomy_dto.g.dart';

/// InstitutionModelPublishedTaxonomyDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [institutionType]
/// * [localLabel]
/// * [createdAt]
/// * [publishedBy]
@BuiltValue()
abstract class InstitutionModelPublishedTaxonomyDto
    implements
        Built<InstitutionModelPublishedTaxonomyDto,
            InstitutionModelPublishedTaxonomyDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'institution_type')
  InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'local_label')
  String? get localLabel;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  InstitutionModelPublishedTaxonomyDto._();

  factory InstitutionModelPublishedTaxonomyDto(
          [void updates(InstitutionModelPublishedTaxonomyDtoBuilder b)]) =
      _$InstitutionModelPublishedTaxonomyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelPublishedTaxonomyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelPublishedTaxonomyDto> get serializer =>
      _$InstitutionModelPublishedTaxonomyDtoSerializer();
}

class _$InstitutionModelPublishedTaxonomyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelPublishedTaxonomyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelPublishedTaxonomyDto,
    _$InstitutionModelPublishedTaxonomyDto
  ];

  @override
  final String wireName = r'InstitutionModelPublishedTaxonomyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelPublishedTaxonomyDto object, {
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
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(
          InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum),
    );
    yield r'local_label';
    yield object.localLabel == null
        ? null
        : serializers.serialize(
            object.localLabel,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelPublishedTaxonomyDto object, {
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
    required InstitutionModelPublishedTaxonomyDtoBuilder result,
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
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum),
          ) as InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'local_label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.localLabel = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelPublishedTaxonomyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelPublishedTaxonomyDtoBuilder();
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

class InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum
      PRE_PRIMARY =
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum PRIMARY =
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum
      SECONDARY =
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum COLLEGE =
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum
      POLYTECHNIC =
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum TVET =
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum
      UNIVERSITY =
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum>
      get serializer =>
          _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnumSerializer;

  const InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum._(String name)
      : super(name);

  static BuiltSet<InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum>
      get values =>
          _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnumValues;
  static InstitutionModelPublishedTaxonomyDtoInstitutionTypeEnum valueOf(
          String name) =>
      _$institutionModelPublishedTaxonomyDtoInstitutionTypeEnumValueOf(name);
}
