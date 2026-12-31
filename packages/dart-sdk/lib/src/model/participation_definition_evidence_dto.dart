//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_evidence_dto.g.dart';

/// ParticipationDefinitionEvidenceDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [reason]
/// * [evidenceRef]
/// * [evidenceProvenance]
@BuiltValue()
abstract class ParticipationDefinitionEvidenceDto
    implements
        Built<ParticipationDefinitionEvidenceDto,
            ParticipationDefinitionEvidenceDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'evidence_provenance')
  String get evidenceProvenance;

  ParticipationDefinitionEvidenceDto._();

  factory ParticipationDefinitionEvidenceDto(
          [void updates(ParticipationDefinitionEvidenceDtoBuilder b)]) =
      _$ParticipationDefinitionEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionEvidenceDto> get serializer =>
      _$ParticipationDefinitionEvidenceDtoSerializer();
}

class _$ParticipationDefinitionEvidenceDtoSerializer
    implements PrimitiveSerializer<ParticipationDefinitionEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionEvidenceDto,
    _$ParticipationDefinitionEvidenceDto
  ];

  @override
  final String wireName = r'ParticipationDefinitionEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionEvidenceDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationDefinitionEvidenceDto object, {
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
    required ParticipationDefinitionEvidenceDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationDefinitionEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionEvidenceDtoBuilder();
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
