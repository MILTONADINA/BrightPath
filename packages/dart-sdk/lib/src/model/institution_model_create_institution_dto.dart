//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_create_institution_dto.g.dart';

/// InstitutionModelCreateInstitutionDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency).
/// * [name]
/// * [institutionType] - Classification only. Choosing a type does not turn on features.
/// * [institutionLevel] - Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
/// * [localLabel]
/// * [organizationType] - Leaf type. Only \"school\" is accepted (ADR-006); any other value answers 422 LEAF_TYPE_INVALID.
/// * [parentOrganizationId] - Same-tenant group root the leaf sits under.
@BuiltValue()
abstract class InstitutionModelCreateInstitutionDto
    implements
        Built<
          InstitutionModelCreateInstitutionDto,
          InstitutionModelCreateInstitutionDtoBuilder
        > {
  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueField(wireName: r'institution_type')
  InstitutionModelCreateInstitutionDtoInstitutionTypeEnum get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueField(wireName: r'institution_level')
  InstitutionModelCreateInstitutionDtoInstitutionLevelEnum?
  get institutionLevel;
  // enum institutionLevelEnum {  pre-primary,  primary,  junior-secondary,  secondary,  tvet,  tertiary,  university,  postgraduate,  };

  @BuiltValueField(wireName: r'local_label')
  String? get localLabel;

  /// Leaf type. Only \"school\" is accepted (ADR-006); any other value answers 422 LEAF_TYPE_INVALID.
  @BuiltValueField(wireName: r'organization_type')
  String? get organizationType;

  /// Same-tenant group root the leaf sits under.
  @BuiltValueField(wireName: r'parent_organization_id')
  String? get parentOrganizationId;

  InstitutionModelCreateInstitutionDto._();

  factory InstitutionModelCreateInstitutionDto([
    void updates(InstitutionModelCreateInstitutionDtoBuilder b),
  ]) = _$InstitutionModelCreateInstitutionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelCreateInstitutionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelCreateInstitutionDto> get serializer =>
      _$InstitutionModelCreateInstitutionDtoSerializer();
}

class _$InstitutionModelCreateInstitutionDtoSerializer
    implements PrimitiveSerializer<InstitutionModelCreateInstitutionDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelCreateInstitutionDto,
    _$InstitutionModelCreateInstitutionDto,
  ];

  @override
  final String wireName = r'InstitutionModelCreateInstitutionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelCreateInstitutionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(
        InstitutionModelCreateInstitutionDtoInstitutionTypeEnum,
      ),
    );
    if (object.institutionLevel != null) {
      yield r'institution_level';
      yield serializers.serialize(
        object.institutionLevel,
        specifiedType: const FullType(
          InstitutionModelCreateInstitutionDtoInstitutionLevelEnum,
        ),
      );
    }
    if (object.localLabel != null) {
      yield r'local_label';
      yield serializers.serialize(
        object.localLabel,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.organizationType != null) {
      yield r'organization_type';
      yield serializers.serialize(
        object.organizationType,
        specifiedType: const FullType(String),
      );
    }
    if (object.parentOrganizationId != null) {
      yield r'parent_organization_id';
      yield serializers.serialize(
        object.parentOrganizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelCreateInstitutionDto object, {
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
    required InstitutionModelCreateInstitutionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'institution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelCreateInstitutionDtoInstitutionTypeEnum,
                    ),
                  )
                  as InstitutionModelCreateInstitutionDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'institution_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelCreateInstitutionDtoInstitutionLevelEnum,
                    ),
                  )
                  as InstitutionModelCreateInstitutionDtoInstitutionLevelEnum;
          result.institutionLevel = valueDes;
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
        case r'organization_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationType = valueDes;
          break;
        case r'parent_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentOrganizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelCreateInstitutionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelCreateInstitutionDtoBuilder();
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

class InstitutionModelCreateInstitutionDtoInstitutionTypeEnum
    extends EnumClass {
  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum
  PRE_PRIMARY =
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnum_PRE_PRIMARY;

  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum PRIMARY =
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnum_PRIMARY;

  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum
  SECONDARY =
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnum_SECONDARY;

  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum COLLEGE =
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnum_COLLEGE;

  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum
  POLYTECHNIC =
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnum_POLYTECHNIC;

  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueEnumConst(wireName: r'TVET')
  static const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum TVET =
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnum_TVET;

  /// Classification only. Choosing a type does not turn on features.
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum
  UNIVERSITY =
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<InstitutionModelCreateInstitutionDtoInstitutionTypeEnum>
  get serializer =>
      _$institutionModelCreateInstitutionDtoInstitutionTypeEnumSerializer;

  const InstitutionModelCreateInstitutionDtoInstitutionTypeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelCreateInstitutionDtoInstitutionTypeEnum>
  get values => _$institutionModelCreateInstitutionDtoInstitutionTypeEnumValues;
  static InstitutionModelCreateInstitutionDtoInstitutionTypeEnum valueOf(
    String name,
  ) => _$institutionModelCreateInstitutionDtoInstitutionTypeEnumValueOf(name);
}

class InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
    extends EnumClass {
  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'pre-primary')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
  prePrimary =
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_prePrimary;

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'primary')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
  primary = _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_primary;

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'junior-secondary')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
  juniorSecondary =
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_juniorSecondary;

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'secondary')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
  secondary =
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_secondary;

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'tvet')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum tvet =
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_tvet;

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
  tertiary =
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_tertiary;

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'university')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
  university =
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_university;

  /// Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.
  @BuiltValueEnumConst(wireName: r'postgraduate')
  static const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum
  postgraduate =
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnum_postgraduate;

  static Serializer<InstitutionModelCreateInstitutionDtoInstitutionLevelEnum>
  get serializer =>
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnumSerializer;

  const InstitutionModelCreateInstitutionDtoInstitutionLevelEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelCreateInstitutionDtoInstitutionLevelEnum>
  get values =>
      _$institutionModelCreateInstitutionDtoInstitutionLevelEnumValues;
  static InstitutionModelCreateInstitutionDtoInstitutionLevelEnum valueOf(
    String name,
  ) => _$institutionModelCreateInstitutionDtoInstitutionLevelEnumValueOf(name);
}
