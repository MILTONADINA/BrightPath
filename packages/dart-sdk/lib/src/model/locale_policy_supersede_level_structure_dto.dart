//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_level_input_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_supersede_level_structure_dto.g.dart';

/// LocalePolicySupersedeLevelStructureDto
///
/// Properties:
/// * [intentId]
/// * [schemaVariantId] - Explicitly selected, admitted schema variant
/// * [effectiveFrom] - ISO date in the school calendar
/// * [levels]
/// * [baseVersionNo] - The version you reviewed (compare-and-set)
@BuiltValue()
abstract class LocalePolicySupersedeLevelStructureDto
    implements
        Built<
          LocalePolicySupersedeLevelStructureDto,
          LocalePolicySupersedeLevelStructureDtoBuilder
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

  /// The version you reviewed (compare-and-set)
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  LocalePolicySupersedeLevelStructureDto._();

  factory LocalePolicySupersedeLevelStructureDto([
    void updates(LocalePolicySupersedeLevelStructureDtoBuilder b),
  ]) = _$LocalePolicySupersedeLevelStructureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySupersedeLevelStructureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySupersedeLevelStructureDto> get serializer =>
      _$LocalePolicySupersedeLevelStructureDtoSerializer();
}

class _$LocalePolicySupersedeLevelStructureDtoSerializer
    implements PrimitiveSerializer<LocalePolicySupersedeLevelStructureDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySupersedeLevelStructureDto,
    _$LocalePolicySupersedeLevelStructureDto,
  ];

  @override
  final String wireName = r'LocalePolicySupersedeLevelStructureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySupersedeLevelStructureDto object, {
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
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicySupersedeLevelStructureDto object, {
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
    required LocalePolicySupersedeLevelStructureDtoBuilder result,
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
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
  LocalePolicySupersedeLevelStructureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySupersedeLevelStructureDtoBuilder();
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
