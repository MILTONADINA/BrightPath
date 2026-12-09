//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_past_due_dto.g.dart';

/// SaasLifecyclePastDueDto
///
/// Properties:
/// * [intentId] - Client intent id for idempotent replay
/// * [baseVersion] - Subscription version the caller last saw
/// * [policyId] - Signed subscription policy version id
/// * [evidenceRef] - Evidence reference (non-collection or settlement)
@BuiltValue()
abstract class SaasLifecyclePastDueDto
    implements Built<SaasLifecyclePastDueDto, SaasLifecyclePastDueDtoBuilder> {
  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Subscription version the caller last saw
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Signed subscription policy version id
  @BuiltValueField(wireName: r'policy_id')
  String get policyId;

  /// Evidence reference (non-collection or settlement)
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  SaasLifecyclePastDueDto._();

  factory SaasLifecyclePastDueDto([
    void updates(SaasLifecyclePastDueDtoBuilder b),
  ]) = _$SaasLifecyclePastDueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecyclePastDueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecyclePastDueDto> get serializer =>
      _$SaasLifecyclePastDueDtoSerializer();
}

class _$SaasLifecyclePastDueDtoSerializer
    implements PrimitiveSerializer<SaasLifecyclePastDueDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecyclePastDueDto,
    _$SaasLifecyclePastDueDto,
  ];

  @override
  final String wireName = r'SaasLifecyclePastDueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecyclePastDueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'policy_id';
    yield serializers.serialize(
      object.policyId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecyclePastDueDto object, {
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
    required SaasLifecyclePastDueDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'policy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyId = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecyclePastDueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecyclePastDueDtoBuilder();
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
