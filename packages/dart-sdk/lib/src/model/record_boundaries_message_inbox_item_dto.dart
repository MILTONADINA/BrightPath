//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_inbox_item_dto.g.dart';

/// RecordBoundariesMessageInboxItemDto
///
/// Properties:
/// * [operationId]
/// * [messageId]
/// * [kind]
/// * [senderUserId]
/// * [classId]
/// * [body]
/// * [attachmentFileIds]
/// * [dispatchedAt]
/// * [readState]
/// * [readAt]
@BuiltValue()
abstract class RecordBoundariesMessageInboxItemDto
    implements
        Built<
          RecordBoundariesMessageInboxItemDto,
          RecordBoundariesMessageInboxItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'kind')
  RecordBoundariesMessageInboxItemDtoKindEnum get kind;
  // enum kindEnum {  class,  direct,  group,  };

  @BuiltValueField(wireName: r'sender_user_id')
  String get senderUserId;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'body')
  String get body;

  @BuiltValueField(wireName: r'attachment_file_ids')
  BuiltList<String> get attachmentFileIds;

  @BuiltValueField(wireName: r'dispatched_at')
  DateTime get dispatchedAt;

  @BuiltValueField(wireName: r'read_state')
  RecordBoundariesMessageInboxItemDtoReadStateEnum get readState;
  // enum readStateEnum {  unread,  read,  };

  @BuiltValueField(wireName: r'read_at')
  DateTime? get readAt;

  RecordBoundariesMessageInboxItemDto._();

  factory RecordBoundariesMessageInboxItemDto([
    void updates(RecordBoundariesMessageInboxItemDtoBuilder b),
  ]) = _$RecordBoundariesMessageInboxItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesMessageInboxItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageInboxItemDto> get serializer =>
      _$RecordBoundariesMessageInboxItemDtoSerializer();
}

class _$RecordBoundariesMessageInboxItemDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesMessageInboxItemDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageInboxItemDto,
    _$RecordBoundariesMessageInboxItemDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageInboxItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageInboxItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'message_id';
    yield serializers.serialize(
      object.messageId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        RecordBoundariesMessageInboxItemDtoKindEnum,
      ),
    );
    yield r'sender_user_id';
    yield serializers.serialize(
      object.senderUserId,
      specifiedType: const FullType(String),
    );
    yield r'class_id';
    yield object.classId == null
        ? null
        : serializers.serialize(
            object.classId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'attachment_file_ids';
    yield serializers.serialize(
      object.attachmentFileIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'dispatched_at';
    yield serializers.serialize(
      object.dispatchedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'read_state';
    yield serializers.serialize(
      object.readState,
      specifiedType: const FullType(
        RecordBoundariesMessageInboxItemDtoReadStateEnum,
      ),
    );
    yield r'read_at';
    yield object.readAt == null
        ? null
        : serializers.serialize(
            object.readAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageInboxItemDto object, {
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
    required RecordBoundariesMessageInboxItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'message_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageInboxItemDtoKindEnum,
                    ),
                  )
                  as RecordBoundariesMessageInboxItemDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'sender_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.senderUserId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classId = valueDes;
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
        case r'attachment_file_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.attachmentFileIds.replace(valueDes);
          break;
        case r'dispatched_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.dispatchedAt = valueDes;
          break;
        case r'read_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageInboxItemDtoReadStateEnum,
                    ),
                  )
                  as RecordBoundariesMessageInboxItemDtoReadStateEnum;
          result.readState = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesMessageInboxItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageInboxItemDtoBuilder();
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

class RecordBoundariesMessageInboxItemDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'class')
  static const RecordBoundariesMessageInboxItemDtoKindEnum class_ =
      _$recordBoundariesMessageInboxItemDtoKindEnum_class_;
  @BuiltValueEnumConst(wireName: r'direct')
  static const RecordBoundariesMessageInboxItemDtoKindEnum direct =
      _$recordBoundariesMessageInboxItemDtoKindEnum_direct;
  @BuiltValueEnumConst(wireName: r'group')
  static const RecordBoundariesMessageInboxItemDtoKindEnum group =
      _$recordBoundariesMessageInboxItemDtoKindEnum_group;

  static Serializer<RecordBoundariesMessageInboxItemDtoKindEnum>
  get serializer => _$recordBoundariesMessageInboxItemDtoKindEnumSerializer;

  const RecordBoundariesMessageInboxItemDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesMessageInboxItemDtoKindEnum> get values =>
      _$recordBoundariesMessageInboxItemDtoKindEnumValues;
  static RecordBoundariesMessageInboxItemDtoKindEnum valueOf(String name) =>
      _$recordBoundariesMessageInboxItemDtoKindEnumValueOf(name);
}

class RecordBoundariesMessageInboxItemDtoReadStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unread')
  static const RecordBoundariesMessageInboxItemDtoReadStateEnum unread =
      _$recordBoundariesMessageInboxItemDtoReadStateEnum_unread;
  @BuiltValueEnumConst(wireName: r'read')
  static const RecordBoundariesMessageInboxItemDtoReadStateEnum read =
      _$recordBoundariesMessageInboxItemDtoReadStateEnum_read;

  static Serializer<RecordBoundariesMessageInboxItemDtoReadStateEnum>
  get serializer =>
      _$recordBoundariesMessageInboxItemDtoReadStateEnumSerializer;

  const RecordBoundariesMessageInboxItemDtoReadStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesMessageInboxItemDtoReadStateEnum>
  get values => _$recordBoundariesMessageInboxItemDtoReadStateEnumValues;
  static RecordBoundariesMessageInboxItemDtoReadStateEnum valueOf(
    String name,
  ) => _$recordBoundariesMessageInboxItemDtoReadStateEnumValueOf(name);
}
