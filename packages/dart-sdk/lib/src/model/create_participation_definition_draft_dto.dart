//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_participation_definition_draft_dto.g.dart';

/// CreateParticipationDefinitionDraftDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [reason]
/// * [evidenceRef]
/// * [evidenceProvenance]
/// * [code]
/// * [inputs] - Permitted raw-count sources
/// * [windowDays]
/// * [formulaRef]
/// * [permittedUse]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [baseDefinitionId] - Latest approved version this corrects
@BuiltValue()
abstract class CreateParticipationDefinitionDraftDto
    implements
        Built<CreateParticipationDefinitionDraftDto,
            CreateParticipationDefinitionDraftDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'evidence_provenance')
  String get evidenceProvenance;

  @BuiltValueField(wireName: r'code')
  String get code;

  /// Permitted raw-count sources
  @BuiltValueField(wireName: r'inputs')
  BuiltList<String> get inputs;

  @BuiltValueField(wireName: r'window_days')
  num get windowDays;

  @BuiltValueField(wireName: r'formula_ref')
  String get formulaRef;

  @BuiltValueField(wireName: r'permitted_use')
  String get permittedUse;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  /// Latest approved version this corrects
  @BuiltValueField(wireName: r'base_definition_id')
  String? get baseDefinitionId;

  CreateParticipationDefinitionDraftDto._();

  factory CreateParticipationDefinitionDraftDto(
          [void updates(CreateParticipationDefinitionDraftDtoBuilder b)]) =
      _$CreateParticipationDefinitionDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateParticipationDefinitionDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateParticipationDefinitionDraftDto> get serializer =>
      _$CreateParticipationDefinitionDraftDtoSerializer();
}

class _$CreateParticipationDefinitionDraftDtoSerializer
    implements PrimitiveSerializer<CreateParticipationDefinitionDraftDto> {
  @override
  final Iterable<Type> types = const [
    CreateParticipationDefinitionDraftDto,
    _$CreateParticipationDefinitionDraftDto
  ];

  @override
  final String wireName = r'CreateParticipationDefinitionDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateParticipationDefinitionDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_provenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'inputs';
    yield serializers.serialize(
      object.inputs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'window_days';
    yield serializers.serialize(
      object.windowDays,
      specifiedType: const FullType(num),
    );
    yield r'formula_ref';
    yield serializers.serialize(
      object.formulaRef,
      specifiedType: const FullType(String),
    );
    yield r'permitted_use';
    yield serializers.serialize(
      object.permittedUse,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.baseDefinitionId != null) {
      yield r'base_definition_id';
      yield serializers.serialize(
        object.baseDefinitionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateParticipationDefinitionDraftDto object, {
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
    required CreateParticipationDefinitionDraftDtoBuilder result,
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
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'evidence_provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceProvenance = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'inputs':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.inputs.replace(valueDes);
          break;
        case r'window_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.windowDays = valueDes;
          break;
        case r'formula_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.formulaRef = valueDes;
          break;
        case r'permitted_use':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.permittedUse = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'base_definition_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.baseDefinitionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateParticipationDefinitionDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateParticipationDefinitionDraftDtoBuilder();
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
