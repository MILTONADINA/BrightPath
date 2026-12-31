//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_rule_decision_dto.g.dart';

/// DutyRuleDecisionDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class DutyRuleDecisionDto
    implements Built<DutyRuleDecisionDto, DutyRuleDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DutyRuleDecisionDto._();

  factory DutyRuleDecisionDto([void updates(DutyRuleDecisionDtoBuilder b)]) =
      _$DutyRuleDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyRuleDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyRuleDecisionDto> get serializer =>
      _$DutyRuleDecisionDtoSerializer();
}

class _$DutyRuleDecisionDtoSerializer
    implements PrimitiveSerializer<DutyRuleDecisionDto> {
  @override
  final Iterable<Type> types = const [
    DutyRuleDecisionDto,
    _$DutyRuleDecisionDto
  ];

  @override
  final String wireName = r'DutyRuleDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyRuleDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DutyRuleDecisionDto object, {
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
    required DutyRuleDecisionDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DutyRuleDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyRuleDecisionDtoBuilder();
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
