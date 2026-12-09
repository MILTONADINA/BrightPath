//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_level_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_level_structure_dto.g.dart';

/// LocalePolicyLevelStructureDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [institutionType] - Server-derived from the school record
/// * [schemaVariantId]
/// * [versionNo]
/// * [status]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [priorVersionId]
/// * [levels]
@BuiltValue()
abstract class LocalePolicyLevelStructureDto
    implements
        Built<
          LocalePolicyLevelStructureDto,
          LocalePolicyLevelStructureDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Server-derived from the school record
  @BuiltValueField(wireName: r'institution_type')
  String get institutionType;

  @BuiltValueField(wireName: r'schema_variant_id')
  String get schemaVariantId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  LocalePolicyLevelStructureDtoStatusEnum get status;
  // enum statusEnum {  current,  superseded,  };

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'prior_version_id')
  String? get priorVersionId;

  @BuiltValueField(wireName: r'levels')
  BuiltList<LocalePolicyLevelDto> get levels;

  LocalePolicyLevelStructureDto._();

  factory LocalePolicyLevelStructureDto([
    void updates(LocalePolicyLevelStructureDtoBuilder b),
  ]) = _$LocalePolicyLevelStructureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLevelStructureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLevelStructureDto> get serializer =>
      _$LocalePolicyLevelStructureDtoSerializer();
}

class _$LocalePolicyLevelStructureDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLevelStructureDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLevelStructureDto,
    _$LocalePolicyLevelStructureDto,
  ];

  @override
  final String wireName = r'LocalePolicyLevelStructureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLevelStructureDto object, {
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
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(String),
    );
    yield r'schema_variant_id';
    yield serializers.serialize(
      object.schemaVariantId,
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
      specifiedType: const FullType(LocalePolicyLevelStructureDtoStatusEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.priorVersionId != null) {
      yield r'prior_version_id';
      yield serializers.serialize(
        object.priorVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'levels';
    yield serializers.serialize(
      object.levels,
      specifiedType: const FullType(BuiltList, [
        FullType(LocalePolicyLevelDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyLevelStructureDto object, {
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
    required LocalePolicyLevelStructureDtoBuilder result,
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
        case r'institution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.institutionType = valueDes;
          break;
        case r'schema_variant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVariantId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyLevelStructureDtoStatusEnum,
                    ),
                  )
                  as LocalePolicyLevelStructureDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'prior_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorVersionId = valueDes;
          break;
        case r'levels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LocalePolicyLevelDto),
                    ]),
                  )
                  as BuiltList<LocalePolicyLevelDto>;
          result.levels.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyLevelStructureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLevelStructureDtoBuilder();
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

class LocalePolicyLevelStructureDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'current')
  static const LocalePolicyLevelStructureDtoStatusEnum current =
      _$localePolicyLevelStructureDtoStatusEnum_current;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LocalePolicyLevelStructureDtoStatusEnum superseded =
      _$localePolicyLevelStructureDtoStatusEnum_superseded;

  static Serializer<LocalePolicyLevelStructureDtoStatusEnum> get serializer =>
      _$localePolicyLevelStructureDtoStatusEnumSerializer;

  const LocalePolicyLevelStructureDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyLevelStructureDtoStatusEnum> get values =>
      _$localePolicyLevelStructureDtoStatusEnumValues;
  static LocalePolicyLevelStructureDtoStatusEnum valueOf(String name) =>
      _$localePolicyLevelStructureDtoStatusEnumValueOf(name);
}
