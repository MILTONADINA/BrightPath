//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_draft_taxonomy_dto.g.dart';

/// InstitutionModelDraftTaxonomyDto
///
/// Properties:
/// * [intentId]
/// * [institutionType]
/// * [localLabel]
/// * [baseVersionNo] - Current version_no; 0 only while no version exists.
@BuiltValue()
abstract class InstitutionModelDraftTaxonomyDto
    implements
        Built<InstitutionModelDraftTaxonomyDto,
            InstitutionModelDraftTaxonomyDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'institution_type')
  InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'local_label')
  String? get localLabel;

  /// Current version_no; 0 only while no version exists.
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  InstitutionModelDraftTaxonomyDto._();

  factory InstitutionModelDraftTaxonomyDto(
          [void updates(InstitutionModelDraftTaxonomyDtoBuilder b)]) =
      _$InstitutionModelDraftTaxonomyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelDraftTaxonomyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelDraftTaxonomyDto> get serializer =>
      _$InstitutionModelDraftTaxonomyDtoSerializer();
}

class _$InstitutionModelDraftTaxonomyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelDraftTaxonomyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelDraftTaxonomyDto,
    _$InstitutionModelDraftTaxonomyDto
  ];

  @override
  final String wireName = r'InstitutionModelDraftTaxonomyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelDraftTaxonomyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType:
          const FullType(InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum),
    );
    if (object.localLabel != null) {
      yield r'local_label';
      yield serializers.serialize(
        object.localLabel,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelDraftTaxonomyDto object, {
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
    required InstitutionModelDraftTaxonomyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum),
          ) as InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum;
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
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelDraftTaxonomyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelDraftTaxonomyDtoBuilder();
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

class InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum PRE_PRIMARY =
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum PRIMARY =
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum SECONDARY =
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum COLLEGE =
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum POLYTECHNIC =
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum TVET =
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum UNIVERSITY =
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum>
      get serializer =>
          _$institutionModelDraftTaxonomyDtoInstitutionTypeEnumSerializer;

  const InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum._(String name)
      : super(name);

  static BuiltSet<InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum>
      get values => _$institutionModelDraftTaxonomyDtoInstitutionTypeEnumValues;
  static InstitutionModelDraftTaxonomyDtoInstitutionTypeEnum valueOf(
          String name) =>
      _$institutionModelDraftTaxonomyDtoInstitutionTypeEnumValueOf(name);
}
