//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_programme_draft_version_dto.g.dart';

/// CreateProgrammeDraftVersionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this draft intent
/// * [organizationId] - Leaf school owning the programme
/// * [academicProgramId] - Academic-programmes record this version belongs to: of this school, published, in force and offered
/// * [programmeKey]
/// * [baseVersion] - Latest version the author read for this programme key in this school (0 when none exists)
/// * [components] - Component course keys, all in the same school
/// * [ruleProvenance] - Rule provenance references, one per rule; a blank entry is refused as missing provenance
/// * [effectiveFrom] - Effective start (YYYY-MM-DD)
/// * [effectiveTo] - Effective end (YYYY-MM-DD); must not precede effective_from
@BuiltValue()
abstract class CreateProgrammeDraftVersionDto
    implements
        Built<CreateProgrammeDraftVersionDto,
            CreateProgrammeDraftVersionDtoBuilder> {
  /// Idempotency key for this draft intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school owning the programme
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Academic-programmes record this version belongs to: of this school, published, in force and offered
  @BuiltValueField(wireName: r'academic_program_id')
  String get academicProgramId;

  @BuiltValueField(wireName: r'programme_key')
  String get programmeKey;

  /// Latest version the author read for this programme key in this school (0 when none exists)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Component course keys, all in the same school
  @BuiltValueField(wireName: r'components')
  BuiltList<String>? get components;

  /// Rule provenance references, one per rule; a blank entry is refused as missing provenance
  @BuiltValueField(wireName: r'rule_provenance')
  BuiltList<String>? get ruleProvenance;

  /// Effective start (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Effective end (YYYY-MM-DD); must not precede effective_from
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  CreateProgrammeDraftVersionDto._();

  factory CreateProgrammeDraftVersionDto(
          [void updates(CreateProgrammeDraftVersionDtoBuilder b)]) =
      _$CreateProgrammeDraftVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateProgrammeDraftVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateProgrammeDraftVersionDto> get serializer =>
      _$CreateProgrammeDraftVersionDtoSerializer();
}

class _$CreateProgrammeDraftVersionDtoSerializer
    implements PrimitiveSerializer<CreateProgrammeDraftVersionDto> {
  @override
  final Iterable<Type> types = const [
    CreateProgrammeDraftVersionDto,
    _$CreateProgrammeDraftVersionDto
  ];

  @override
  final String wireName = r'CreateProgrammeDraftVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateProgrammeDraftVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'academic_program_id';
    yield serializers.serialize(
      object.academicProgramId,
      specifiedType: const FullType(String),
    );
    yield r'programme_key';
    yield serializers.serialize(
      object.programmeKey,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    if (object.components != null) {
      yield r'components';
      yield serializers.serialize(
        object.components,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.ruleProvenance != null) {
      yield r'rule_provenance';
      yield serializers.serialize(
        object.ruleProvenance,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateProgrammeDraftVersionDto object, {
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
    required CreateProgrammeDraftVersionDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'academic_program_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicProgramId = valueDes;
          break;
        case r'programme_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeKey = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'components':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.components.replace(valueDes);
          break;
        case r'rule_provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.ruleProvenance.replace(valueDes);
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateProgrammeDraftVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateProgrammeDraftVersionDtoBuilder();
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
