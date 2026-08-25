//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'suggest_message_dto.g.dart';

/// SuggestMessageDto
///
/// Properties:
/// * [context] - Context for the message
/// * [recipientType] - Recipient type
/// * [messageType] - Message type
@BuiltValue()
abstract class SuggestMessageDto
    implements Built<SuggestMessageDto, SuggestMessageDtoBuilder> {
  /// Context for the message
  @BuiltValueField(wireName: r'context')
  String get context;

  /// Recipient type
  @BuiltValueField(wireName: r'recipientType')
  SuggestMessageDtoRecipientTypeEnum get recipientType;
  // enum recipientTypeEnum {  parent,  student,  staff,  };

  /// Message type
  @BuiltValueField(wireName: r'messageType')
  SuggestMessageDtoMessageTypeEnum get messageType;
  // enum messageTypeEnum {  announcement,  reminder,  notification,  feedback,  };

  SuggestMessageDto._();

  factory SuggestMessageDto([void updates(SuggestMessageDtoBuilder b)]) =
      _$SuggestMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SuggestMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SuggestMessageDto> get serializer =>
      _$SuggestMessageDtoSerializer();
}

class _$SuggestMessageDtoSerializer
    implements PrimitiveSerializer<SuggestMessageDto> {
  @override
  final Iterable<Type> types = const [SuggestMessageDto, _$SuggestMessageDto];

  @override
  final String wireName = r'SuggestMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SuggestMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'context';
    yield serializers.serialize(
      object.context,
      specifiedType: const FullType(String),
    );
    yield r'recipientType';
    yield serializers.serialize(
      object.recipientType,
      specifiedType: const FullType(SuggestMessageDtoRecipientTypeEnum),
    );
    yield r'messageType';
    yield serializers.serialize(
      object.messageType,
      specifiedType: const FullType(SuggestMessageDtoMessageTypeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SuggestMessageDto object, {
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
    required SuggestMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'context':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.context = valueDes;
          break;
        case r'recipientType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SuggestMessageDtoRecipientTypeEnum,
                    ),
                  )
                  as SuggestMessageDtoRecipientTypeEnum;
          result.recipientType = valueDes;
          break;
        case r'messageType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SuggestMessageDtoMessageTypeEnum,
                    ),
                  )
                  as SuggestMessageDtoMessageTypeEnum;
          result.messageType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SuggestMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SuggestMessageDtoBuilder();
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

class SuggestMessageDtoRecipientTypeEnum extends EnumClass {
  /// Recipient type
  @BuiltValueEnumConst(wireName: r'parent')
  static const SuggestMessageDtoRecipientTypeEnum parent =
      _$suggestMessageDtoRecipientTypeEnum_parent;

  /// Recipient type
  @BuiltValueEnumConst(wireName: r'student')
  static const SuggestMessageDtoRecipientTypeEnum student =
      _$suggestMessageDtoRecipientTypeEnum_student;

  /// Recipient type
  @BuiltValueEnumConst(wireName: r'staff')
  static const SuggestMessageDtoRecipientTypeEnum staff =
      _$suggestMessageDtoRecipientTypeEnum_staff;

  static Serializer<SuggestMessageDtoRecipientTypeEnum> get serializer =>
      _$suggestMessageDtoRecipientTypeEnumSerializer;

  const SuggestMessageDtoRecipientTypeEnum._(String name) : super(name);

  static BuiltSet<SuggestMessageDtoRecipientTypeEnum> get values =>
      _$suggestMessageDtoRecipientTypeEnumValues;
  static SuggestMessageDtoRecipientTypeEnum valueOf(String name) =>
      _$suggestMessageDtoRecipientTypeEnumValueOf(name);
}

class SuggestMessageDtoMessageTypeEnum extends EnumClass {
  /// Message type
  @BuiltValueEnumConst(wireName: r'announcement')
  static const SuggestMessageDtoMessageTypeEnum announcement =
      _$suggestMessageDtoMessageTypeEnum_announcement;

  /// Message type
  @BuiltValueEnumConst(wireName: r'reminder')
  static const SuggestMessageDtoMessageTypeEnum reminder =
      _$suggestMessageDtoMessageTypeEnum_reminder;

  /// Message type
  @BuiltValueEnumConst(wireName: r'notification')
  static const SuggestMessageDtoMessageTypeEnum notification =
      _$suggestMessageDtoMessageTypeEnum_notification;

  /// Message type
  @BuiltValueEnumConst(wireName: r'feedback')
  static const SuggestMessageDtoMessageTypeEnum feedback =
      _$suggestMessageDtoMessageTypeEnum_feedback;

  static Serializer<SuggestMessageDtoMessageTypeEnum> get serializer =>
      _$suggestMessageDtoMessageTypeEnumSerializer;

  const SuggestMessageDtoMessageTypeEnum._(String name) : super(name);

  static BuiltSet<SuggestMessageDtoMessageTypeEnum> get values =>
      _$suggestMessageDtoMessageTypeEnumValues;
  static SuggestMessageDtoMessageTypeEnum valueOf(String name) =>
      _$suggestMessageDtoMessageTypeEnumValueOf(name);
}
