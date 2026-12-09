//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/message_sender_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'message_response_dto.g.dart';

/// MessageResponseDto
///
/// Properties:
/// * [id] - Message ID
/// * [conversationId] - Conversation ID
/// * [sender] - Sender information
/// * [content] - Message content
/// * [contentType] - Content type (text, image, file, system)
/// * [attachmentUrl] - Attachment URL if present
/// * [clientMessageId] - Client-generated message ID for idempotency
/// * [replyToId] - ID of the message being replied to
/// * [isEdited] - Whether the message has been edited
/// * [createdAt] - Message creation timestamp
/// * [updatedAt] - Message last update timestamp
@BuiltValue()
abstract class MessageResponseDto
    implements Built<MessageResponseDto, MessageResponseDtoBuilder> {
  /// Message ID
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Conversation ID
  @BuiltValueField(wireName: r'conversationId')
  String get conversationId;

  /// Sender information
  @BuiltValueField(wireName: r'sender')
  MessageSenderDto get sender;

  /// Message content
  @BuiltValueField(wireName: r'content')
  String get content;

  /// Content type (text, image, file, system)
  @BuiltValueField(wireName: r'contentType')
  String get contentType;

  /// Attachment URL if present
  @BuiltValueField(wireName: r'attachmentUrl')
  String? get attachmentUrl;

  /// Client-generated message ID for idempotency
  @BuiltValueField(wireName: r'clientMessageId')
  String? get clientMessageId;

  /// ID of the message being replied to
  @BuiltValueField(wireName: r'replyToId')
  String? get replyToId;

  /// Whether the message has been edited
  @BuiltValueField(wireName: r'isEdited')
  bool get isEdited;

  /// Message creation timestamp
  @BuiltValueField(wireName: r'createdAt')
  String get createdAt;

  /// Message last update timestamp
  @BuiltValueField(wireName: r'updatedAt')
  String? get updatedAt;

  MessageResponseDto._();

  factory MessageResponseDto([void updates(MessageResponseDtoBuilder b)]) =
      _$MessageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MessageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MessageResponseDto> get serializer =>
      _$MessageResponseDtoSerializer();
}

class _$MessageResponseDtoSerializer
    implements PrimitiveSerializer<MessageResponseDto> {
  @override
  final Iterable<Type> types = const [MessageResponseDto, _$MessageResponseDto];

  @override
  final String wireName = r'MessageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MessageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'conversationId';
    yield serializers.serialize(
      object.conversationId,
      specifiedType: const FullType(String),
    );
    yield r'sender';
    yield serializers.serialize(
      object.sender,
      specifiedType: const FullType(MessageSenderDto),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    yield r'contentType';
    yield serializers.serialize(
      object.contentType,
      specifiedType: const FullType(String),
    );
    if (object.attachmentUrl != null) {
      yield r'attachmentUrl';
      yield serializers.serialize(
        object.attachmentUrl,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.clientMessageId != null) {
      yield r'clientMessageId';
      yield serializers.serialize(
        object.clientMessageId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.replyToId != null) {
      yield r'replyToId';
      yield serializers.serialize(
        object.replyToId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'isEdited';
    yield serializers.serialize(
      object.isEdited,
      specifiedType: const FullType(bool),
    );
    yield r'createdAt';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
    if (object.updatedAt != null) {
      yield r'updatedAt';
      yield serializers.serialize(
        object.updatedAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MessageResponseDto object, {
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
    required MessageResponseDtoBuilder result,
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
        case r'conversationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conversationId = valueDes;
          break;
        case r'sender':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(MessageSenderDto),
                  )
                  as MessageSenderDto;
          result.sender.replace(valueDes);
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        case r'contentType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentType = valueDes;
          break;
        case r'attachmentUrl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.attachmentUrl = valueDes;
          break;
        case r'clientMessageId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.clientMessageId = valueDes;
          break;
        case r'replyToId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.replyToId = valueDes;
          break;
        case r'isEdited':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEdited = valueDes;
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
        case r'updatedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MessageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MessageResponseDtoBuilder();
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
