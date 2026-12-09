//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_eligibility_policy_dto.g.dart';

/// RecordEligibilityPolicyDto
///
/// Properties:
/// * [expectedVersion] - Latest policy version the caller read (0 when none exists); a stale value is refused
/// * [ruleRefs] - Decision kinds the policy references. No numeric threshold or debt bar is accepted.
/// * [noticeText] - Notice shown to learners
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordEligibilityPolicyDto
    implements
        Built<RecordEligibilityPolicyDto, RecordEligibilityPolicyDtoBuilder> {
  /// Latest policy version the caller read (0 when none exists); a stale value is refused
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Decision kinds the policy references. No numeric threshold or debt bar is accepted.
  @BuiltValueField(wireName: r'rule_refs')
  BuiltList<RecordEligibilityPolicyDtoRuleRefsEnum> get ruleRefs;
  // enum ruleRefsEnum {  attendance_decision,  prerequisite_decision,  attempt_decision,  accommodation_decision,  administrative_decision,  };

  /// Notice shown to learners
  @BuiltValueField(wireName: r'notice_text')
  String get noticeText;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordEligibilityPolicyDto._();

  factory RecordEligibilityPolicyDto([
    void updates(RecordEligibilityPolicyDtoBuilder b),
  ]) = _$RecordEligibilityPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordEligibilityPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordEligibilityPolicyDto> get serializer =>
      _$RecordEligibilityPolicyDtoSerializer();
}

class _$RecordEligibilityPolicyDtoSerializer
    implements PrimitiveSerializer<RecordEligibilityPolicyDto> {
  @override
  final Iterable<Type> types = const [
    RecordEligibilityPolicyDto,
    _$RecordEligibilityPolicyDto,
  ];

  @override
  final String wireName = r'RecordEligibilityPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordEligibilityPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'rule_refs';
    yield serializers.serialize(
      object.ruleRefs,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordEligibilityPolicyDtoRuleRefsEnum),
      ]),
    );
    yield r'notice_text';
    yield serializers.serialize(
      object.noticeText,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordEligibilityPolicyDto object, {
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
    required RecordEligibilityPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'rule_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordEligibilityPolicyDtoRuleRefsEnum),
                    ]),
                  )
                  as BuiltList<RecordEligibilityPolicyDtoRuleRefsEnum>;
          result.ruleRefs.replace(valueDes);
          break;
        case r'notice_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeText = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordEligibilityPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordEligibilityPolicyDtoBuilder();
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

class RecordEligibilityPolicyDtoRuleRefsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'attendance_decision')
  static const RecordEligibilityPolicyDtoRuleRefsEnum attendanceDecision =
      _$recordEligibilityPolicyDtoRuleRefsEnum_attendanceDecision;
  @BuiltValueEnumConst(wireName: r'prerequisite_decision')
  static const RecordEligibilityPolicyDtoRuleRefsEnum prerequisiteDecision =
      _$recordEligibilityPolicyDtoRuleRefsEnum_prerequisiteDecision;
  @BuiltValueEnumConst(wireName: r'attempt_decision')
  static const RecordEligibilityPolicyDtoRuleRefsEnum attemptDecision =
      _$recordEligibilityPolicyDtoRuleRefsEnum_attemptDecision;
  @BuiltValueEnumConst(wireName: r'accommodation_decision')
  static const RecordEligibilityPolicyDtoRuleRefsEnum accommodationDecision =
      _$recordEligibilityPolicyDtoRuleRefsEnum_accommodationDecision;
  @BuiltValueEnumConst(wireName: r'administrative_decision')
  static const RecordEligibilityPolicyDtoRuleRefsEnum administrativeDecision =
      _$recordEligibilityPolicyDtoRuleRefsEnum_administrativeDecision;

  static Serializer<RecordEligibilityPolicyDtoRuleRefsEnum> get serializer =>
      _$recordEligibilityPolicyDtoRuleRefsEnumSerializer;

  const RecordEligibilityPolicyDtoRuleRefsEnum._(String name) : super(name);

  static BuiltSet<RecordEligibilityPolicyDtoRuleRefsEnum> get values =>
      _$recordEligibilityPolicyDtoRuleRefsEnumValues;
  static RecordEligibilityPolicyDtoRuleRefsEnum valueOf(String name) =>
      _$recordEligibilityPolicyDtoRuleRefsEnumValueOf(name);
}
