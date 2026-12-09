//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_request_excuse_dto.g.dart';

/// TertiaryRequestExcuseDto
///
/// Properties:
/// * [intentId]
/// * [sessionId]
/// * [learnerId]
/// * [policyRuleId] - Approved EXCUSE policy version
/// * [reasonCategory] - A reason category of the approved policy
/// * [minimumEvidence] - Minimum (non-clinical) evidence reference
/// * [healthEvidenceRefs] - Restricted health-evidence references; stored quarantined until scanned
@BuiltValue()
abstract class TertiaryRequestExcuseDto
    implements
        Built<TertiaryRequestExcuseDto, TertiaryRequestExcuseDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Approved EXCUSE policy version
  @BuiltValueField(wireName: r'policy_rule_id')
  String get policyRuleId;

  /// A reason category of the approved policy
  @BuiltValueField(wireName: r'reason_category')
  String get reasonCategory;

  /// Minimum (non-clinical) evidence reference
  @BuiltValueField(wireName: r'minimum_evidence')
  String? get minimumEvidence;

  /// Restricted health-evidence references; stored quarantined until scanned
  @BuiltValueField(wireName: r'health_evidence_refs')
  BuiltList<String>? get healthEvidenceRefs;

  TertiaryRequestExcuseDto._();

  factory TertiaryRequestExcuseDto([
    void updates(TertiaryRequestExcuseDtoBuilder b),
  ]) = _$TertiaryRequestExcuseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRequestExcuseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRequestExcuseDto> get serializer =>
      _$TertiaryRequestExcuseDtoSerializer();
}

class _$TertiaryRequestExcuseDtoSerializer
    implements PrimitiveSerializer<TertiaryRequestExcuseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRequestExcuseDto,
    _$TertiaryRequestExcuseDto,
  ];

  @override
  final String wireName = r'TertiaryRequestExcuseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRequestExcuseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'policy_rule_id';
    yield serializers.serialize(
      object.policyRuleId,
      specifiedType: const FullType(String),
    );
    yield r'reason_category';
    yield serializers.serialize(
      object.reasonCategory,
      specifiedType: const FullType(String),
    );
    if (object.minimumEvidence != null) {
      yield r'minimum_evidence';
      yield serializers.serialize(
        object.minimumEvidence,
        specifiedType: const FullType(String),
      );
    }
    if (object.healthEvidenceRefs != null) {
      yield r'health_evidence_refs';
      yield serializers.serialize(
        object.healthEvidenceRefs,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRequestExcuseDto object, {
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
    required TertiaryRequestExcuseDtoBuilder result,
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
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'policy_rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyRuleId = valueDes;
          break;
        case r'reason_category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCategory = valueDes;
          break;
        case r'minimum_evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.minimumEvidence = valueDes;
          break;
        case r'health_evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.healthEvidenceRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRequestExcuseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRequestExcuseDtoBuilder();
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
