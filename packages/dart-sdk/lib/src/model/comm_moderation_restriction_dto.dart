//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_restriction_dto.g.dart';

/// CommModerationRestrictionDto
///
/// Properties:
/// * [id]
/// * [scope]
/// * [conditions]
/// * [notice]
/// * [startsAt]
/// * [expiresAt]
/// * [appealAvailable] - The restricted party may appeal; always true
@BuiltValue()
abstract class CommModerationRestrictionDto
    implements
        Built<
          CommModerationRestrictionDto,
          CommModerationRestrictionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'scope')
  CommModerationRestrictionDtoScopeEnum get scope;
  // enum scopeEnum {  message,  conversation_send,  };

  @BuiltValueField(wireName: r'conditions')
  String get conditions;

  @BuiltValueField(wireName: r'notice')
  String get notice;

  @BuiltValueField(wireName: r'starts_at')
  DateTime get startsAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// The restricted party may appeal; always true
  @BuiltValueField(wireName: r'appeal_available')
  bool get appealAvailable;

  CommModerationRestrictionDto._();

  factory CommModerationRestrictionDto([
    void updates(CommModerationRestrictionDtoBuilder b),
  ]) = _$CommModerationRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRestrictionDto> get serializer =>
      _$CommModerationRestrictionDtoSerializer();
}

class _$CommModerationRestrictionDtoSerializer
    implements PrimitiveSerializer<CommModerationRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRestrictionDto,
    _$CommModerationRestrictionDto,
  ];

  @override
  final String wireName = r'CommModerationRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(CommModerationRestrictionDtoScopeEnum),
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
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'appeal_available';
    yield serializers.serialize(
      object.appealAvailable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRestrictionDto object, {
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
    required CommModerationRestrictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'scope':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              CommModerationRestrictionDtoScopeEnum,
            ),
          ) as CommModerationRestrictionDtoScopeEnum;
          result.scope = valueDes;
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
        case r'starts_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.startsAt = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'appeal_available':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.appealAvailable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRestrictionDtoBuilder();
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

class CommModerationRestrictionDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'message')
  static const CommModerationRestrictionDtoScopeEnum message =
      _$commModerationRestrictionDtoScopeEnum_message;
  @BuiltValueEnumConst(wireName: r'conversation_send')
  static const CommModerationRestrictionDtoScopeEnum conversationSend =
      _$commModerationRestrictionDtoScopeEnum_conversationSend;

  static Serializer<CommModerationRestrictionDtoScopeEnum> get serializer =>
      _$commModerationRestrictionDtoScopeEnumSerializer;

  const CommModerationRestrictionDtoScopeEnum._(String name) : super(name);

  static BuiltSet<CommModerationRestrictionDtoScopeEnum> get values =>
      _$commModerationRestrictionDtoScopeEnumValues;
  static CommModerationRestrictionDtoScopeEnum valueOf(String name) =>
      _$commModerationRestrictionDtoScopeEnumValueOf(name);
}
