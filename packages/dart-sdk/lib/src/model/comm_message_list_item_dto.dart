//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_message_recipient_dto.dart';
import 'package:brightpath_api/src/model/comm_message_person_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_message_list_item_dto.g.dart';

/// CommMessageListItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [senderId]
/// * [recipientId]
/// * [subject]
/// * [content]
/// * [body] - Alias of content for legacy history views
/// * [isRead]
/// * [readAt]
/// * [isArchived]
/// * [status]
/// * [parentMessageId]
/// * [sentAt]
/// * [createdAt]
/// * [sender]
/// * [recipient]
/// * [recipients]
/// * [recipientCount]
@BuiltValue()
abstract class CommMessageListItemDto
    implements Built<CommMessageListItemDto, CommMessageListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'sender_id')
  String get senderId;

  @BuiltValueField(wireName: r'recipient_id')
  String? get recipientId;

  @BuiltValueField(wireName: r'subject')
  String get subject;

  @BuiltValueField(wireName: r'content')
  String get content;

  /// Alias of content for legacy history views
  @BuiltValueField(wireName: r'body')
  String get body;

  @BuiltValueField(wireName: r'is_read')
  bool get isRead;

  @BuiltValueField(wireName: r'read_at')
  DateTime? get readAt;

  @BuiltValueField(wireName: r'is_archived')
  bool get isArchived;

  @BuiltValueField(wireName: r'status')
  CommMessageListItemDtoStatusEnum get status;
  // enum statusEnum {  read,  unread,  };

  @BuiltValueField(wireName: r'parent_message_id')
  String? get parentMessageId;

  @BuiltValueField(wireName: r'sent_at')
  DateTime get sentAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'sender')
  CommMessagePersonDto? get sender;

  @BuiltValueField(wireName: r'recipient')
  CommMessageRecipientDto? get recipient;

  @BuiltValueField(wireName: r'recipients')
  BuiltList<CommMessageRecipientDto> get recipients;

  @BuiltValueField(wireName: r'recipient_count')
  num get recipientCount;

  CommMessageListItemDto._();

  factory CommMessageListItemDto([
    void updates(CommMessageListItemDtoBuilder b),
  ]) = _$CommMessageListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommMessageListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommMessageListItemDto> get serializer =>
      _$CommMessageListItemDtoSerializer();
}

class _$CommMessageListItemDtoSerializer
    implements PrimitiveSerializer<CommMessageListItemDto> {
  @override
  final Iterable<Type> types = const [
    CommMessageListItemDto,
    _$CommMessageListItemDto,
  ];

  @override
  final String wireName = r'CommMessageListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommMessageListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'sender_id';
    yield serializers.serialize(
      object.senderId,
      specifiedType: const FullType(String),
    );
    if (object.recipientId != null) {
      yield r'recipient_id';
      yield serializers.serialize(
        object.recipientId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'is_read';
    yield serializers.serialize(
      object.isRead,
      specifiedType: const FullType(bool),
    );
    if (object.readAt != null) {
      yield r'read_at';
      yield serializers.serialize(
        object.readAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'is_archived';
    yield serializers.serialize(
      object.isArchived,
      specifiedType: const FullType(bool),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CommMessageListItemDtoStatusEnum),
    );
    if (object.parentMessageId != null) {
      yield r'parent_message_id';
      yield serializers.serialize(
        object.parentMessageId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'sent_at';
    yield serializers.serialize(
      object.sentAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.sender != null) {
      yield r'sender';
      yield serializers.serialize(
        object.sender,
        specifiedType: const FullType.nullable(CommMessagePersonDto),
      );
    }
    if (object.recipient != null) {
      yield r'recipient';
      yield serializers.serialize(
        object.recipient,
        specifiedType: const FullType.nullable(CommMessageRecipientDto),
      );
    }
    yield r'recipients';
    yield serializers.serialize(
      object.recipients,
      specifiedType: const FullType(BuiltList, [
        FullType(CommMessageRecipientDto),
      ]),
    );
    yield r'recipient_count';
    yield serializers.serialize(
      object.recipientCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommMessageListItemDto object, {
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
    required CommMessageListItemDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'sender_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.senderId = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recipientId = valueDes;
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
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
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        case r'is_read':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isRead = valueDes;
          break;
        case r'read_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.readAt = valueDes;
          break;
        case r'is_archived':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isArchived = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommMessageListItemDtoStatusEnum,
                    ),
                  )
                  as CommMessageListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'parent_message_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentMessageId = valueDes;
          break;
        case r'sent_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.sentAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'sender':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CommMessagePersonDto,
                    ),
                  )
                  as CommMessagePersonDto?;
          if (valueDes == null) continue;
          result.sender.replace(valueDes);
          break;
        case r'recipient':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CommMessageRecipientDto,
                    ),
                  )
                  as CommMessageRecipientDto?;
          if (valueDes == null) continue;
          result.recipient.replace(valueDes);
          break;
        case r'recipients':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommMessageRecipientDto),
                    ]),
                  )
                  as BuiltList<CommMessageRecipientDto>;
          result.recipients.replace(valueDes);
          break;
        case r'recipient_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.recipientCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommMessageListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommMessageListItemDtoBuilder();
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

class CommMessageListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'read')
  static const CommMessageListItemDtoStatusEnum read =
      _$commMessageListItemDtoStatusEnum_read;
  @BuiltValueEnumConst(wireName: r'unread')
  static const CommMessageListItemDtoStatusEnum unread =
      _$commMessageListItemDtoStatusEnum_unread;

  static Serializer<CommMessageListItemDtoStatusEnum> get serializer =>
      _$commMessageListItemDtoStatusEnumSerializer;

  const CommMessageListItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CommMessageListItemDtoStatusEnum> get values =>
      _$commMessageListItemDtoStatusEnumValues;
  static CommMessageListItemDtoStatusEnum valueOf(String name) =>
      _$commMessageListItemDtoStatusEnumValueOf(name);
}
