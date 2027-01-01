//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_retention_rule_dto.g.dart';

/// PublishRetentionRuleDto
///
/// Properties:
/// * [ruleId]
/// * [reviewedVersion] - The reviewed version; a changed rule conflicts.
/// * [intentId]
@BuiltValue()
abstract class PublishRetentionRuleDto
    implements Built<PublishRetentionRuleDto, PublishRetentionRuleDtoBuilder> {
  @BuiltValueField(wireName: r'rule_id')
  String get ruleId;

  /// The reviewed version; a changed rule conflicts.
  @BuiltValueField(wireName: r'reviewed_version')
  num get reviewedVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishRetentionRuleDto._();

  factory PublishRetentionRuleDto(
          [void updates(PublishRetentionRuleDtoBuilder b)]) =
      _$PublishRetentionRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishRetentionRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishRetentionRuleDto> get serializer =>
      _$PublishRetentionRuleDtoSerializer();
}

class _$PublishRetentionRuleDtoSerializer
    implements PrimitiveSerializer<PublishRetentionRuleDto> {
  @override
  final Iterable<Type> types = const [
    PublishRetentionRuleDto,
    _$PublishRetentionRuleDto
  ];

  @override
  final String wireName = r'PublishRetentionRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishRetentionRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'rule_id';
    yield serializers.serialize(
      object.ruleId,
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
    PublishRetentionRuleDto object, {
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
    required PublishRetentionRuleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'rule_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.ruleId = valueDes;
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
  PublishRetentionRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishRetentionRuleDtoBuilder();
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
