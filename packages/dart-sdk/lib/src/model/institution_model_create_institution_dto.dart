//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_create_institution_dto.g.dart';

/// InstitutionModelCreateInstitutionDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency).
/// * [name]
/// * [institutionType] - Classification only. Choosing a type does not turn on features.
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

  @BuiltValueField(wireName: r'local_label')
  JsonObject? get localLabel;

  /// Leaf type. Only \"school\" is accepted (ADR-006); any other value answers 422 LEAF_TYPE_INVALID.
  @BuiltValueField(wireName: r'organization_type')
  String? get organizationType;

  /// Same-tenant group root the leaf sits under.
  @BuiltValueField(wireName: r'parent_organization_id')
  JsonObject? get parentOrganizationId;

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
    if (object.localLabel != null) {
      yield r'local_label';
      yield serializers.serialize(
        object.localLabel,
        specifiedType: const FullType.nullable(JsonObject),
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
        specifiedType: const FullType.nullable(JsonObject),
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
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              InstitutionModelCreateInstitutionDtoInstitutionTypeEnum,
            ),
          ) as InstitutionModelCreateInstitutionDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'local_label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.localLabel = valueDes;
          break;
        case r'organization_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationType = valueDes;
          break;
        case r'parent_organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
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
