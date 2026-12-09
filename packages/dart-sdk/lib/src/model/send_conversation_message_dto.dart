//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_conversation_message_dto.g.dart';

/// SendConversationMessageDto
///
/// Properties:
/// * [conversationId] - Conversation this message belongs to
/// * [clientMessageId] - Stable client-generated identity reused for every retry of this logical send
/// * [content]
/// * [messageType]
/// * [attachmentUrl] - Deprecated and refused (feature-09 FR-025): a URL is never attachment identity; send attachment_file_id instead.
/// * [attachmentFileId] - Id of a USABLE chat attachment the sender uploaded through the file lifecycle in the same tenant and school (BP-FILE-ATTACH-001).
@BuiltValue()
abstract class SendConversationMessageDto
    implements
        Built<SendConversationMessageDto, SendConversationMessageDtoBuilder> {
  /// Conversation this message belongs to
  @BuiltValueField(wireName: r'conversation_id')
  String? get conversationId;

  /// Stable client-generated identity reused for every retry of this logical send
  @BuiltValueField(wireName: r'clientMessageId')
  String get clientMessageId;

  @BuiltValueField(wireName: r'content')
  String get content;

  @BuiltValueField(wireName: r'message_type')
  SendConversationMessageDtoMessageTypeEnum? get messageType;
  // enum messageTypeEnum {  text,  image,  file,  };

  /// Deprecated and refused (feature-09 FR-025): a URL is never attachment identity; send attachment_file_id instead.
  @Deprecated('attachmentUrl has been deprecated')
  @BuiltValueField(wireName: r'attachment_url')
  String? get attachmentUrl;

  /// Id of a USABLE chat attachment the sender uploaded through the file lifecycle in the same tenant and school (BP-FILE-ATTACH-001).
  @BuiltValueField(wireName: r'attachment_file_id')
  String? get attachmentFileId;

  SendConversationMessageDto._();

  factory SendConversationMessageDto([
    void updates(SendConversationMessageDtoBuilder b),
  ]) = _$SendConversationMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendConversationMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendConversationMessageDto> get serializer =>
      _$SendConversationMessageDtoSerializer();
}

class _$SendConversationMessageDtoSerializer
    implements PrimitiveSerializer<SendConversationMessageDto> {
  @override
  final Iterable<Type> types = const [
    SendConversationMessageDto,
    _$SendConversationMessageDto,
  ];

  @override
  final String wireName = r'SendConversationMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendConversationMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.conversationId != null) {
      yield r'conversation_id';
      yield serializers.serialize(
        object.conversationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'clientMessageId';
    yield serializers.serialize(
      object.clientMessageId,
      specifiedType: const FullType(String),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    if (object.messageType != null) {
      yield r'message_type';
      yield serializers.serialize(
        object.messageType,
        specifiedType: const FullType(
          SendConversationMessageDtoMessageTypeEnum,
        ),
      );
    }
    if (object.attachmentUrl != null) {
      yield r'attachment_url';
      yield serializers.serialize(
        object.attachmentUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.attachmentFileId != null) {
      yield r'attachment_file_id';
      yield serializers.serialize(
        object.attachmentFileId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SendConversationMessageDto object, {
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
    required SendConversationMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'conversation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conversationId = valueDes;
          break;
        case r'clientMessageId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientMessageId = valueDes;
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
        case r'message_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SendConversationMessageDtoMessageTypeEnum,
                    ),
                  )
                  as SendConversationMessageDtoMessageTypeEnum;
          result.messageType = valueDes;
          break;
        case r'attachment_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachmentUrl = valueDes;
          break;
        case r'attachment_file_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachmentFileId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendConversationMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendConversationMessageDtoBuilder();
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

class SendConversationMessageDtoMessageTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'text')
  static const SendConversationMessageDtoMessageTypeEnum text =
      _$sendConversationMessageDtoMessageTypeEnum_text;
  @BuiltValueEnumConst(wireName: r'image')
  static const SendConversationMessageDtoMessageTypeEnum image =
      _$sendConversationMessageDtoMessageTypeEnum_image;
  @BuiltValueEnumConst(wireName: r'file')
  static const SendConversationMessageDtoMessageTypeEnum file =
      _$sendConversationMessageDtoMessageTypeEnum_file;

  static Serializer<SendConversationMessageDtoMessageTypeEnum> get serializer =>
      _$sendConversationMessageDtoMessageTypeEnumSerializer;

  const SendConversationMessageDtoMessageTypeEnum._(String name) : super(name);

  static BuiltSet<SendConversationMessageDtoMessageTypeEnum> get values =>
      _$sendConversationMessageDtoMessageTypeEnumValues;
  static SendConversationMessageDtoMessageTypeEnum valueOf(String name) =>
      _$sendConversationMessageDtoMessageTypeEnumValueOf(name);
}
