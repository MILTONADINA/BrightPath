//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activate_gpa_rule_dto.g.dart';

/// ActivateGpaRuleDto
///
/// Properties:
/// * [intentId] - Client idempotency key. A retry with the same key returns the same rule version.
/// * [treatments] - Treatment elements keyed by name. Every element is required; each value must be one of the closed set: publication_states=published; periods=all_terms; attempted_vs_earned=earned_credits|attempted_credits; transfer=include|exclude; failed=include_zero; withdrawn=include|exclude; incomplete=exclude; repeats=latest_attempt|all_attempts; amnesty=none; programme_change=carry_forward; rounding=half_up_2dp. Unknown keys and out-of-set values are refused (422 GPA.RULE.INVALID_VALUE).
@BuiltValue()
abstract class ActivateGpaRuleDto
    implements Built<ActivateGpaRuleDto, ActivateGpaRuleDtoBuilder> {
  /// Client idempotency key. A retry with the same key returns the same rule version.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Treatment elements keyed by name. Every element is required; each value must be one of the closed set: publication_states=published; periods=all_terms; attempted_vs_earned=earned_credits|attempted_credits; transfer=include|exclude; failed=include_zero; withdrawn=include|exclude; incomplete=exclude; repeats=latest_attempt|all_attempts; amnesty=none; programme_change=carry_forward; rounding=half_up_2dp. Unknown keys and out-of-set values are refused (422 GPA.RULE.INVALID_VALUE).
  @BuiltValueField(wireName: r'treatments')
  BuiltMap<String, JsonObject?> get treatments;

  ActivateGpaRuleDto._();

  factory ActivateGpaRuleDto([void updates(ActivateGpaRuleDtoBuilder b)]) =
      _$ActivateGpaRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivateGpaRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivateGpaRuleDto> get serializer =>
      _$ActivateGpaRuleDtoSerializer();
}

class _$ActivateGpaRuleDtoSerializer
    implements PrimitiveSerializer<ActivateGpaRuleDto> {
  @override
  final Iterable<Type> types = const [ActivateGpaRuleDto, _$ActivateGpaRuleDto];

  @override
  final String wireName = r'ActivateGpaRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivateGpaRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'treatments';
    yield serializers.serialize(
      object.treatments,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivateGpaRuleDto object, {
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
    required ActivateGpaRuleDtoBuilder result,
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
        case r'treatments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.treatments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivateGpaRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivateGpaRuleDtoBuilder();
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
