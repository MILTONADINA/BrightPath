//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conversation_response_dto.g.dart';

/// ConversationResponseDto
///
/// Properties:
/// * [id] - Conversation ID
/// * [type] - Conversation type (direct or group)
/// * [title] - Conversation title (for group conversations)
/// * [participants] - List of participant user IDs
/// * [lastMessage] - Last message in the conversation
/// * [lastMessageAt] - Timestamp of last message
/// * [unreadCount] - Number of unread messages for the requesting user
/// * [createdAt] - Conversation creation timestamp
@BuiltValue()
abstract class ConversationResponseDto
    implements Built<ConversationResponseDto, ConversationResponseDtoBuilder> {
  /// Conversation ID
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Conversation type (direct or group)
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Conversation title (for group conversations)
  @BuiltValueField(wireName: r'title')
  String? get title;

  /// List of participant user IDs
  @BuiltValueField(wireName: r'participants')
  BuiltList<String> get participants;

  /// Last message in the conversation
  @BuiltValueField(wireName: r'lastMessage')
  JsonObject? get lastMessage;

  /// Timestamp of last message
  @BuiltValueField(wireName: r'lastMessageAt')
  String? get lastMessageAt;

  /// Number of unread messages for the requesting user
  @BuiltValueField(wireName: r'unreadCount')
  num get unreadCount;

  /// Conversation creation timestamp
  @BuiltValueField(wireName: r'createdAt')
  String get createdAt;

  ConversationResponseDto._();

  factory ConversationResponseDto([
    void updates(ConversationResponseDtoBuilder b),
  ]) = _$ConversationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConversationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConversationResponseDto> get serializer =>
      _$ConversationResponseDtoSerializer();
}

class _$ConversationResponseDtoSerializer
    implements PrimitiveSerializer<ConversationResponseDto> {
  @override
  final Iterable<Type> types = const [
    ConversationResponseDto,
    _$ConversationResponseDto,
  ];

  @override
  final String wireName = r'ConversationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConversationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'participants';
    yield serializers.serialize(
      object.participants,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.lastMessage != null) {
      yield r'lastMessage';
      yield serializers.serialize(
        object.lastMessage,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.lastMessageAt != null) {
      yield r'lastMessageAt';
      yield serializers.serialize(
        object.lastMessageAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'unreadCount';
    yield serializers.serialize(
      object.unreadCount,
      specifiedType: const FullType(num),
    );
    yield r'createdAt';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConversationResponseDto object, {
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
    required ConversationResponseDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.title = valueDes;
          break;
        case r'participants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.participants.replace(valueDes);
          break;
        case r'lastMessage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.lastMessage = valueDes;
          break;
        case r'lastMessageAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lastMessageAt = valueDes;
          break;
        case r'unreadCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.unreadCount = valueDes;
          break;
        case r'createdAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConversationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConversationResponseDtoBuilder();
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
