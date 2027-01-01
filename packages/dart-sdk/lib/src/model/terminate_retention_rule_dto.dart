//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'terminate_retention_rule_dto.g.dart';

/// TerminateRetentionRuleDto
///
/// Properties:
/// * [reason] - The reason the published rule ends.
/// * [reviewedVersion] - The published version the person saw.
/// * [intentId]
@BuiltValue()
abstract class TerminateRetentionRuleDto
    implements
        Built<TerminateRetentionRuleDto, TerminateRetentionRuleDtoBuilder> {
  /// The reason the published rule ends.
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The published version the person saw.
  @BuiltValueField(wireName: r'reviewed_version')
  num get reviewedVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TerminateRetentionRuleDto._();

  factory TerminateRetentionRuleDto(
          [void updates(TerminateRetentionRuleDtoBuilder b)]) =
      _$TerminateRetentionRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TerminateRetentionRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TerminateRetentionRuleDto> get serializer =>
      _$TerminateRetentionRuleDtoSerializer();
}

class _$TerminateRetentionRuleDtoSerializer
    implements PrimitiveSerializer<TerminateRetentionRuleDto> {
  @override
  final Iterable<Type> types = const [
    TerminateRetentionRuleDto,
    _$TerminateRetentionRuleDto
  ];

  @override
  final String wireName = r'TerminateRetentionRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TerminateRetentionRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_version';
    yield serializers.serialize(
      object.reviewedVersion,
      specifiedType: const FullType(num),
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
    TerminateRetentionRuleDto object, {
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
    required TerminateRetentionRuleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'reviewed_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.reviewedVersion = valueDes;
          break;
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
  TerminateRetentionRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TerminateRetentionRuleDtoBuilder();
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
