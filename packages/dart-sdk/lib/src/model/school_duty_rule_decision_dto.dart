//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_duty_rule_decision_dto.g.dart';

/// SchoolDutyRuleDecisionDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
@BuiltValue()
abstract class SchoolDutyRuleDecisionDto
    implements
        Built<SchoolDutyRuleDecisionDto, SchoolDutyRuleDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  SchoolDutyRuleDecisionDto._();

  factory SchoolDutyRuleDecisionDto(
          [void updates(SchoolDutyRuleDecisionDtoBuilder b)]) =
      _$SchoolDutyRuleDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolDutyRuleDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolDutyRuleDecisionDto> get serializer =>
      _$SchoolDutyRuleDecisionDtoSerializer();
}

class _$SchoolDutyRuleDecisionDtoSerializer
    implements PrimitiveSerializer<SchoolDutyRuleDecisionDto> {
  @override
  final Iterable<Type> types = const [
    SchoolDutyRuleDecisionDto,
    _$SchoolDutyRuleDecisionDto
  ];

  @override
  final String wireName = r'SchoolDutyRuleDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolDutyRuleDecisionDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolDutyRuleDecisionDto object, {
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
    required SchoolDutyRuleDecisionDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolDutyRuleDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolDutyRuleDecisionDtoBuilder();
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
