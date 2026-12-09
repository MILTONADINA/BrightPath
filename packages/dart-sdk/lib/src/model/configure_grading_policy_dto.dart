//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configure_grading_policy_dto.g.dart';

/// ConfigureGradingPolicyDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [policyVersion] - Policy version, strictly next
/// * [moderationRequired] - Unmoderated marks may not publish when true
/// * [boardApprovalRequired] - Board approval is always required to publish (must be true)
/// * [separationRequired] - Board approver must differ from the moderator when true
@BuiltValue()
abstract class ConfigureGradingPolicyDto
    implements
        Built<ConfigureGradingPolicyDto, ConfigureGradingPolicyDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Policy version, strictly next
  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  /// Unmoderated marks may not publish when true
  @BuiltValueField(wireName: r'moderation_required')
  bool get moderationRequired;

  /// Board approval is always required to publish (must be true)
  @BuiltValueField(wireName: r'board_approval_required')
  bool get boardApprovalRequired;

  /// Board approver must differ from the moderator when true
  @BuiltValueField(wireName: r'separation_required')
  bool get separationRequired;

  ConfigureGradingPolicyDto._();

  factory ConfigureGradingPolicyDto([
    void updates(ConfigureGradingPolicyDtoBuilder b),
  ]) = _$ConfigureGradingPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfigureGradingPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfigureGradingPolicyDto> get serializer =>
      _$ConfigureGradingPolicyDtoSerializer();
}

class _$ConfigureGradingPolicyDtoSerializer
    implements PrimitiveSerializer<ConfigureGradingPolicyDto> {
  @override
  final Iterable<Type> types = const [
    ConfigureGradingPolicyDto,
    _$ConfigureGradingPolicyDto,
  ];

  @override
  final String wireName = r'ConfigureGradingPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfigureGradingPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'moderation_required';
    yield serializers.serialize(
      object.moderationRequired,
      specifiedType: const FullType(bool),
    );
    yield r'board_approval_required';
    yield serializers.serialize(
      object.boardApprovalRequired,
      specifiedType: const FullType(bool),
    );
    yield r'separation_required';
    yield serializers.serialize(
      object.separationRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfigureGradingPolicyDto object, {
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
    required ConfigureGradingPolicyDtoBuilder result,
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
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'moderation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.moderationRequired = valueDes;
          break;
        case r'board_approval_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.boardApprovalRequired = valueDes;
          break;
        case r'separation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.separationRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConfigureGradingPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfigureGradingPolicyDtoBuilder();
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
