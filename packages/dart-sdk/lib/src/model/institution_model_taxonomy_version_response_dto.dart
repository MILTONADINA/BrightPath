//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_taxonomy_version_response_dto.g.dart';

/// InstitutionModelTaxonomyVersionResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [institutionType]
/// * [localLabel]
/// * [createdAt]
@BuiltValue()
abstract class InstitutionModelTaxonomyVersionResponseDto
    implements
        Built<
          InstitutionModelTaxonomyVersionResponseDto,
          InstitutionModelTaxonomyVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'institution_type')
  InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'local_label')
  String? get localLabel;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  InstitutionModelTaxonomyVersionResponseDto._();

  factory InstitutionModelTaxonomyVersionResponseDto([
    void updates(InstitutionModelTaxonomyVersionResponseDtoBuilder b),
  ]) = _$InstitutionModelTaxonomyVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelTaxonomyVersionResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelTaxonomyVersionResponseDto>
  get serializer => _$InstitutionModelTaxonomyVersionResponseDtoSerializer();
}

class _$InstitutionModelTaxonomyVersionResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionModelTaxonomyVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelTaxonomyVersionResponseDto,
    _$InstitutionModelTaxonomyVersionResponseDto,
  ];

  @override
  final String wireName = r'InstitutionModelTaxonomyVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelTaxonomyVersionResponseDto object, {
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
        InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum,
      ),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelTaxonomyVersionResponseDto object, {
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
    required InstitutionModelTaxonomyVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'institution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum,
                    ),
                  )
                  as InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'local_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.localLabel = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelTaxonomyVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelTaxonomyVersionResponseDtoBuilder();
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

class InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  PRE_PRIMARY =
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  PRIMARY =
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  SECONDARY =
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  COLLEGE =
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  POLYTECHNIC =
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  TVET = _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  UNIVERSITY =
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<
    InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum
  >
  get serializer =>
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnumSerializer;

  const InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum._(
    String name,
  ) : super(name);

  static BuiltSet<InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum>
  get values =>
      _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnumValues;
  static InstitutionModelTaxonomyVersionResponseDtoInstitutionTypeEnum valueOf(
    String name,
  ) => _$institutionModelTaxonomyVersionResponseDtoInstitutionTypeEnumValueOf(
    name,
  );
}
