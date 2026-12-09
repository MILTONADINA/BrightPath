//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_level_input_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_create_level_structure_dto.g.dart';

/// LocalePolicyCreateLevelStructureDto
///
/// Properties:
/// * [intentId]
/// * [schemaVariantId] - Explicitly selected, admitted schema variant
/// * [effectiveFrom] - ISO date in the school calendar
/// * [levels]
/// * [organizationId] - Target school (ADR-006 leaf); checked against your scope
@BuiltValue()
abstract class LocalePolicyCreateLevelStructureDto
    implements
        Built<
          LocalePolicyCreateLevelStructureDto,
          LocalePolicyCreateLevelStructureDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Explicitly selected, admitted schema variant
  @BuiltValueField(wireName: r'schema_variant_id')
  String get schemaVariantId;

  /// ISO date in the school calendar
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'levels')
  BuiltList<LocalePolicyLevelInputDto> get levels;

  /// Target school (ADR-006 leaf); checked against your scope
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  LocalePolicyCreateLevelStructureDto._();

  factory LocalePolicyCreateLevelStructureDto([
    void updates(LocalePolicyCreateLevelStructureDtoBuilder b),
  ]) = _$LocalePolicyCreateLevelStructureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyCreateLevelStructureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyCreateLevelStructureDto> get serializer =>
      _$LocalePolicyCreateLevelStructureDtoSerializer();
}

class _$LocalePolicyCreateLevelStructureDtoSerializer
    implements PrimitiveSerializer<LocalePolicyCreateLevelStructureDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyCreateLevelStructureDto,
    _$LocalePolicyCreateLevelStructureDto,
  ];

  @override
  final String wireName = r'LocalePolicyCreateLevelStructureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyCreateLevelStructureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'schema_variant_id';
    yield serializers.serialize(
      object.schemaVariantId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'levels';
    yield serializers.serialize(
      object.levels,
      specifiedType: const FullType(BuiltList, [
        FullType(LocalePolicyLevelInputDto),
      ]),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyCreateLevelStructureDto object, {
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
    required LocalePolicyCreateLevelStructureDtoBuilder result,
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
        case r'schema_variant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVariantId = valueDes;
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
        case r'levels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LocalePolicyLevelInputDto),
                    ]),
                  )
                  as BuiltList<LocalePolicyLevelInputDto>;
          result.levels.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyCreateLevelStructureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyCreateLevelStructureDtoBuilder();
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
