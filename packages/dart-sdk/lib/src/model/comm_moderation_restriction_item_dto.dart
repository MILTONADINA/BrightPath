//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_restriction_item_dto.g.dart';

/// CommModerationRestrictionItemDto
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
abstract class CommModerationRestrictionItemDto
    implements
        Built<
          CommModerationRestrictionItemDto,
          CommModerationRestrictionItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'scope')
  CommModerationRestrictionItemDtoScopeEnum get scope;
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

  CommModerationRestrictionItemDto._();

  factory CommModerationRestrictionItemDto([
    void updates(CommModerationRestrictionItemDtoBuilder b),
  ]) = _$CommModerationRestrictionItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRestrictionItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRestrictionItemDto> get serializer =>
      _$CommModerationRestrictionItemDtoSerializer();
}

class _$CommModerationRestrictionItemDtoSerializer
    implements PrimitiveSerializer<CommModerationRestrictionItemDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRestrictionItemDto,
    _$CommModerationRestrictionItemDto,
  ];

  @override
  final String wireName = r'CommModerationRestrictionItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRestrictionItemDto object, {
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
      specifiedType: const FullType(CommModerationRestrictionItemDtoScopeEnum),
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
    CommModerationRestrictionItemDto object, {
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
    required CommModerationRestrictionItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationRestrictionItemDtoScopeEnum,
                    ),
                  )
                  as CommModerationRestrictionItemDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'conditions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conditions = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notice = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startsAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'appeal_available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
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
  CommModerationRestrictionItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRestrictionItemDtoBuilder();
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

class CommModerationRestrictionItemDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'message')
  static const CommModerationRestrictionItemDtoScopeEnum message =
      _$commModerationRestrictionItemDtoScopeEnum_message;
  @BuiltValueEnumConst(wireName: r'conversation_send')
  static const CommModerationRestrictionItemDtoScopeEnum conversationSend =
      _$commModerationRestrictionItemDtoScopeEnum_conversationSend;

  static Serializer<CommModerationRestrictionItemDtoScopeEnum> get serializer =>
      _$commModerationRestrictionItemDtoScopeEnumSerializer;

  const CommModerationRestrictionItemDtoScopeEnum._(String name) : super(name);

  static BuiltSet<CommModerationRestrictionItemDtoScopeEnum> get values =>
      _$commModerationRestrictionItemDtoScopeEnumValues;
  static CommModerationRestrictionItemDtoScopeEnum valueOf(String name) =>
      _$commModerationRestrictionItemDtoScopeEnumValueOf(name);
}
