//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_message_dto.g.dart';

/// CreateMessageDto
///
/// Properties:
/// * [conversationId] - Conversation this message belongs to
/// * [content] - Message content (text body). May be an empty string only when an attachmentFileId is present (e.g. image-only messages); otherwise required.
/// * [contentType] - Content type of the message
/// * [attachmentUrl] - Deprecated and refused (feature-09 FR-025): a URL is never attachment identity. Any value is rejected with VALIDATION.FIELD_INVALID; send attachmentFileId instead.
/// * [attachmentFileId] - Id of a USABLE chat attachment the sender uploaded through the file lifecycle in the same tenant and school (BP-FILE-ATTACH-001). It is linked to this message only; a file linked elsewhere is refused.
/// * [clientMessageId] - Client-generated unique ID for idempotent message creation. If a message with this ID already exists, the existing message is returned.
/// * [replyToId] - ID of the message being replied to
@BuiltValue()
abstract class CreateMessageDto
    implements Built<CreateMessageDto, CreateMessageDtoBuilder> {
  /// Conversation this message belongs to
  @BuiltValueField(wireName: r'conversationId')
  String get conversationId;

  /// Message content (text body). May be an empty string only when an attachmentFileId is present (e.g. image-only messages); otherwise required.
  @BuiltValueField(wireName: r'content')
  String get content;

  /// Content type of the message
  @BuiltValueField(wireName: r'contentType')
  CreateMessageDtoContentTypeEnum? get contentType;
  // enum contentTypeEnum {  text,  image,  file,  system,  };

  /// Deprecated and refused (feature-09 FR-025): a URL is never attachment identity. Any value is rejected with VALIDATION.FIELD_INVALID; send attachmentFileId instead.
  @Deprecated('attachmentUrl has been deprecated')
  @BuiltValueField(wireName: r'attachmentUrl')
  String? get attachmentUrl;

  /// Id of a USABLE chat attachment the sender uploaded through the file lifecycle in the same tenant and school (BP-FILE-ATTACH-001). It is linked to this message only; a file linked elsewhere is refused.
  @BuiltValueField(wireName: r'attachmentFileId')
  String? get attachmentFileId;

  /// Client-generated unique ID for idempotent message creation. If a message with this ID already exists, the existing message is returned.
  @BuiltValueField(wireName: r'clientMessageId')
  String get clientMessageId;

  /// ID of the message being replied to
  @BuiltValueField(wireName: r'replyToId')
  String? get replyToId;

  CreateMessageDto._();

  factory CreateMessageDto([void updates(CreateMessageDtoBuilder b)]) =
      _$CreateMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMessageDtoBuilder b) =>
      b..contentType = CreateMessageDtoContentTypeEnum.valueOf('text');

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMessageDto> get serializer =>
      _$CreateMessageDtoSerializer();
}

class _$CreateMessageDtoSerializer
    implements PrimitiveSerializer<CreateMessageDto> {
  @override
  final Iterable<Type> types = const [CreateMessageDto, _$CreateMessageDto];

  @override
  final String wireName = r'CreateMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'conversationId';
    yield serializers.serialize(
      object.conversationId,
      specifiedType: const FullType(String),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    if (object.contentType != null) {
      yield r'contentType';
      yield serializers.serialize(
        object.contentType,
        specifiedType: const FullType(CreateMessageDtoContentTypeEnum),
      );
    }
    if (object.attachmentUrl != null) {
      yield r'attachmentUrl';
      yield serializers.serialize(
        object.attachmentUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.attachmentFileId != null) {
      yield r'attachmentFileId';
      yield serializers.serialize(
        object.attachmentFileId,
        specifiedType: const FullType(String),
      );
    }
    yield r'clientMessageId';
    yield serializers.serialize(
      object.clientMessageId,
      specifiedType: const FullType(String),
    );
    if (object.replyToId != null) {
      yield r'replyToId';
      yield serializers.serialize(
        object.replyToId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMessageDto object, {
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
    required CreateMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'conversationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conversationId = valueDes;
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
                    specifiedType: const FullType(
                      CreateMessageDtoContentTypeEnum,
                    ),
                  )
                  as CreateMessageDtoContentTypeEnum;
          result.contentType = valueDes;
          break;
        case r'attachmentUrl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachmentUrl = valueDes;
          break;
        case r'attachmentFileId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachmentFileId = valueDes;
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
        case r'replyToId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replyToId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMessageDtoBuilder();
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

class CreateMessageDtoContentTypeEnum extends EnumClass {
  /// Content type of the message
  @BuiltValueEnumConst(wireName: r'text')
  static const CreateMessageDtoContentTypeEnum text =
      _$createMessageDtoContentTypeEnum_text;

  /// Content type of the message
  @BuiltValueEnumConst(wireName: r'image')
  static const CreateMessageDtoContentTypeEnum image =
      _$createMessageDtoContentTypeEnum_image;

  /// Content type of the message
  @BuiltValueEnumConst(wireName: r'file')
  static const CreateMessageDtoContentTypeEnum file =
      _$createMessageDtoContentTypeEnum_file;

  /// Content type of the message
  @BuiltValueEnumConst(wireName: r'system')
  static const CreateMessageDtoContentTypeEnum system =
      _$createMessageDtoContentTypeEnum_system;

  static Serializer<CreateMessageDtoContentTypeEnum> get serializer =>
      _$createMessageDtoContentTypeEnumSerializer;

  const CreateMessageDtoContentTypeEnum._(String name) : super(name);

  static BuiltSet<CreateMessageDtoContentTypeEnum> get values =>
      _$createMessageDtoContentTypeEnumValues;
  static CreateMessageDtoContentTypeEnum valueOf(String name) =>
      _$createMessageDtoContentTypeEnumValueOf(name);
}
