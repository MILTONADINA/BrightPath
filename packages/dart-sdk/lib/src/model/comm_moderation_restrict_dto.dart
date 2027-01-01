//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_restrict_dto.g.dart';

/// CommModerationRestrictDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [reasons] - Plain-language reasons recorded with the step
/// * [reviewedVersion] - The sequence number of the last step the reviewer read; a case that changed since is refused
/// * [scope]
/// * [durationHours] - Duration of the restriction in hours; it expires after this
/// * [conditions] - Conditions the restricted party must meet, in plain language
/// * [notice] - Notice to the restricted party: what is restricted, why, for how long and how to appeal
@BuiltValue()
abstract class CommModerationRestrictDto
    implements
        Built<CommModerationRestrictDto, CommModerationRestrictDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Plain-language reasons recorded with the step
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  /// The sequence number of the last step the reviewer read; a case that changed since is refused
  @BuiltValueField(wireName: r'reviewed_version')
  num get reviewedVersion;

  @BuiltValueField(wireName: r'scope')
  CommModerationRestrictDtoScopeEnum get scope;
  // enum scopeEnum {  message,  conversation_send,  };

  /// Duration of the restriction in hours; it expires after this
  @BuiltValueField(wireName: r'duration_hours')
  num get durationHours;

  /// Conditions the restricted party must meet, in plain language
  @BuiltValueField(wireName: r'conditions')
  String get conditions;

  /// Notice to the restricted party: what is restricted, why, for how long and how to appeal
  @BuiltValueField(wireName: r'notice')
  String get notice;

  CommModerationRestrictDto._();

  factory CommModerationRestrictDto(
          [void updates(CommModerationRestrictDtoBuilder b)]) =
      _$CommModerationRestrictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRestrictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRestrictDto> get serializer =>
      _$CommModerationRestrictDtoSerializer();
}

class _$CommModerationRestrictDtoSerializer
    implements PrimitiveSerializer<CommModerationRestrictDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRestrictDto,
    _$CommModerationRestrictDto
  ];

  @override
  final String wireName = r'CommModerationRestrictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRestrictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_version';
    yield serializers.serialize(
      object.reviewedVersion,
      specifiedType: const FullType(num),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(CommModerationRestrictDtoScopeEnum),
    );
    yield r'duration_hours';
    yield serializers.serialize(
      object.durationHours,
      specifiedType: const FullType(num),
    );
    yield r'conditions';
    yield serializers.serialize(
      object.conditions,
      specifiedType: const FullType(String),
    );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRestrictDto object, {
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
    required CommModerationRestrictDtoBuilder result,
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
        case r'reasons':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasons = valueDes;
          break;
        case r'reviewed_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.reviewedVersion = valueDes;
          break;
        case r'scope':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommModerationRestrictDtoScopeEnum),
          ) as CommModerationRestrictDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'duration_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.durationHours = valueDes;
          break;
        case r'conditions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.conditions = valueDes;
          break;
        case r'notice':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationRestrictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRestrictDtoBuilder();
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

class CommModerationRestrictDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'message')
  static const CommModerationRestrictDtoScopeEnum message =
      _$commModerationRestrictDtoScopeEnum_message;
  @BuiltValueEnumConst(wireName: r'conversation_send')
  static const CommModerationRestrictDtoScopeEnum conversationSend =
      _$commModerationRestrictDtoScopeEnum_conversationSend;

  static Serializer<CommModerationRestrictDtoScopeEnum> get serializer =>
      _$commModerationRestrictDtoScopeEnumSerializer;

  const CommModerationRestrictDtoScopeEnum._(String name) : super(name);

  static BuiltSet<CommModerationRestrictDtoScopeEnum> get values =>
      _$commModerationRestrictDtoScopeEnumValues;
  static CommModerationRestrictDtoScopeEnum valueOf(String name) =>
      _$commModerationRestrictDtoScopeEnumValueOf(name);
}
