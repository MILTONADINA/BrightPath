//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'progression_policy_draft_dto.g.dart';

/// ProgressionPolicyDraftDto
///
/// Properties:
/// * [reasonRef]
/// * [evidenceRef]
/// * [provenanceRef]
/// * [intentId]
/// * [effectiveFrom]
/// * [effectiveTo] - Half-open end date; omit or null for an open interval
/// * [ruleRef]
/// * [requiredEvidence]
/// * [noticeRef]
/// * [appealRef]
@BuiltValue()
abstract class ProgressionPolicyDraftDto
    implements
        Built<ProgressionPolicyDraftDto, ProgressionPolicyDraftDtoBuilder> {
  @BuiltValueField(wireName: r'reason_ref')
  String get reasonRef;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  /// Half-open end date; omit or null for an open interval
  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  @BuiltValueField(wireName: r'rule_ref')
  String get ruleRef;

  @BuiltValueField(wireName: r'required_evidence')
  BuiltSet<String> get requiredEvidence;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'appeal_ref')
  String get appealRef;

  ProgressionPolicyDraftDto._();

  factory ProgressionPolicyDraftDto(
          [void updates(ProgressionPolicyDraftDtoBuilder b)]) =
      _$ProgressionPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgressionPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgressionPolicyDraftDto> get serializer =>
      _$ProgressionPolicyDraftDtoSerializer();
}

class _$ProgressionPolicyDraftDtoSerializer
    implements PrimitiveSerializer<ProgressionPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    ProgressionPolicyDraftDto,
    _$ProgressionPolicyDraftDto
  ];

  @override
  final String wireName = r'ProgressionPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgressionPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason_ref';
    yield serializers.serialize(
      object.reasonRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(Date),
      );
    }
    yield r'rule_ref';
    yield serializers.serialize(
      object.ruleRef,
      specifiedType: const FullType(String),
    );
    yield r'required_evidence';
    yield serializers.serialize(
      object.requiredEvidence,
      specifiedType: const FullType(BuiltSet, [FullType(String)]),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_ref';
    yield serializers.serialize(
      object.appealRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgressionPolicyDraftDto object, {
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
    required ProgressionPolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonRef = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'provenance_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'rule_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.ruleRef = valueDes;
          break;
        case r'required_evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltSet, [FullType(String)]),
          ) as BuiltSet<String>;
          result.requiredEvidence.replace(valueDes);
          break;
        case r'notice_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.noticeRef = valueDes;
          break;
        case r'appeal_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.appealRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgressionPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgressionPolicyDraftDtoBuilder();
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
