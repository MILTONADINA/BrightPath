//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_taxonomy_draft_response_dto.g.dart';

/// InstitutionModelTaxonomyDraftResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [draftNo]
/// * [baseVersionNo]
/// * [draftedBy]
/// * [createdAt]
/// * [institutionType]
/// * [localLabel]
@BuiltValue()
abstract class InstitutionModelTaxonomyDraftResponseDto
    implements
        Built<InstitutionModelTaxonomyDraftResponseDto,
            InstitutionModelTaxonomyDraftResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'draft_no')
  num get draftNo;

  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'institution_type')
  InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'local_label')
  String? get localLabel;

  InstitutionModelTaxonomyDraftResponseDto._();

  factory InstitutionModelTaxonomyDraftResponseDto(
          [void updates(InstitutionModelTaxonomyDraftResponseDtoBuilder b)]) =
      _$InstitutionModelTaxonomyDraftResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelTaxonomyDraftResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelTaxonomyDraftResponseDto> get serializer =>
      _$InstitutionModelTaxonomyDraftResponseDtoSerializer();
}

class _$InstitutionModelTaxonomyDraftResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionModelTaxonomyDraftResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelTaxonomyDraftResponseDto,
    _$InstitutionModelTaxonomyDraftResponseDto
  ];

  @override
  final String wireName = r'InstitutionModelTaxonomyDraftResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelTaxonomyDraftResponseDto object, {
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
    yield r'draft_no';
    yield serializers.serialize(
      object.draftNo,
      specifiedType: const FullType(num),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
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
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(
          InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum),
    );
    yield r'local_label';
    yield object.localLabel == null
        ? null
        : serializers.serialize(
            object.localLabel,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelTaxonomyDraftResponseDto object, {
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
    required InstitutionModelTaxonomyDraftResponseDtoBuilder result,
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
        case r'draft_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.draftNo = valueDes;
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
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
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum),
          ) as InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelTaxonomyDraftResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelTaxonomyDraftResponseDtoBuilder();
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

class InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      PRE_PRIMARY =
      _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      PRIMARY =
      _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      SECONDARY =
      _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      COLLEGE =
      _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      POLYTECHNIC =
      _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      TVET = _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum
      UNIVERSITY =
      _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum>
      get serializer =>
          _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnumSerializer;

  const InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum._(
      String name)
      : super(name);

  static BuiltSet<InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum>
      get values =>
          _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnumValues;
  static InstitutionModelTaxonomyDraftResponseDtoInstitutionTypeEnum valueOf(
          String name) =>
      _$institutionModelTaxonomyDraftResponseDtoInstitutionTypeEnumValueOf(
          name);
}
