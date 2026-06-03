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
/// * [subject] - Message subject line
/// * [body] - Message body content
/// * [recipients] - Array of recipient identifiers (UUIDs)
/// * [recipientType] - Type of recipient targeting
/// * [priority] - Message priority level
@BuiltValue()
abstract class CreateMessageDto implements Built<CreateMessageDto, CreateMessageDtoBuilder> {
  /// Message subject line
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// Message body content
  @BuiltValueField(wireName: r'body')
  String get body;

  /// Array of recipient identifiers (UUIDs)
  @BuiltValueField(wireName: r'recipients')
  BuiltList<String> get recipients;

  /// Type of recipient targeting
  @BuiltValueField(wireName: r'recipient_type')
  CreateMessageDtoRecipientTypeEnum get recipientType;
  // enum recipientTypeEnum {  individual,  role,  class,  all,  };

  /// Message priority level
  @BuiltValueField(wireName: r'priority')
  CreateMessageDtoPriorityEnum? get priority;
  // enum priorityEnum {  low,  normal,  high,  urgent,  };

  CreateMessageDto._();

  factory CreateMessageDto([void updates(CreateMessageDtoBuilder b)]) = _$CreateMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMessageDto> get serializer => _$CreateMessageDtoSerializer();
}

class _$CreateMessageDtoSerializer implements PrimitiveSerializer<CreateMessageDto> {
  @override
  final Iterable<Type> types = const [CreateMessageDto, _$CreateMessageDto];

  @override
  final String wireName = r'CreateMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'recipients';
    yield serializers.serialize(
      object.recipients,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'recipient_type';
    yield serializers.serialize(
      object.recipientType,
      specifiedType: const FullType(CreateMessageDtoRecipientTypeEnum),
    );
    if (object.priority != null) {
      yield r'priority';
      yield serializers.serialize(
        object.priority,
        specifiedType: const FullType(CreateMessageDtoPriorityEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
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
        case r'subject':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subject = valueDes;
          break;
        case r'body':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.body = valueDes;
          break;
        case r'recipients':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.recipients.replace(valueDes);
          break;
        case r'recipient_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateMessageDtoRecipientTypeEnum),
          ) as CreateMessageDtoRecipientTypeEnum;
          result.recipientType = valueDes;
          break;
        case r'priority':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateMessageDtoPriorityEnum),
          ) as CreateMessageDtoPriorityEnum;
          result.priority = valueDes;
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

class CreateMessageDtoRecipientTypeEnum extends EnumClass {

  /// Type of recipient targeting
  @BuiltValueEnumConst(wireName: r'individual')
  static const CreateMessageDtoRecipientTypeEnum individual = _$createMessageDtoRecipientTypeEnum_individual;
  /// Type of recipient targeting
  @BuiltValueEnumConst(wireName: r'role')
  static const CreateMessageDtoRecipientTypeEnum role = _$createMessageDtoRecipientTypeEnum_role;
  /// Type of recipient targeting
  @BuiltValueEnumConst(wireName: r'class')
  static const CreateMessageDtoRecipientTypeEnum class_ = _$createMessageDtoRecipientTypeEnum_class_;
  /// Type of recipient targeting
  @BuiltValueEnumConst(wireName: r'all')
  static const CreateMessageDtoRecipientTypeEnum all = _$createMessageDtoRecipientTypeEnum_all;

  static Serializer<CreateMessageDtoRecipientTypeEnum> get serializer => _$createMessageDtoRecipientTypeEnumSerializer;

  const CreateMessageDtoRecipientTypeEnum._(String name): super(name);

  static BuiltSet<CreateMessageDtoRecipientTypeEnum> get values => _$createMessageDtoRecipientTypeEnumValues;
  static CreateMessageDtoRecipientTypeEnum valueOf(String name) => _$createMessageDtoRecipientTypeEnumValueOf(name);
}

class CreateMessageDtoPriorityEnum extends EnumClass {

  /// Message priority level
  @BuiltValueEnumConst(wireName: r'low')
  static const CreateMessageDtoPriorityEnum low = _$createMessageDtoPriorityEnum_low;
  /// Message priority level
  @BuiltValueEnumConst(wireName: r'normal')
  static const CreateMessageDtoPriorityEnum normal = _$createMessageDtoPriorityEnum_normal;
  /// Message priority level
  @BuiltValueEnumConst(wireName: r'high')
  static const CreateMessageDtoPriorityEnum high = _$createMessageDtoPriorityEnum_high;
  /// Message priority level
  @BuiltValueEnumConst(wireName: r'urgent')
  static const CreateMessageDtoPriorityEnum urgent = _$createMessageDtoPriorityEnum_urgent;

  static Serializer<CreateMessageDtoPriorityEnum> get serializer => _$createMessageDtoPriorityEnumSerializer;

  const CreateMessageDtoPriorityEnum._(String name): super(name);

  static BuiltSet<CreateMessageDtoPriorityEnum> get values => _$createMessageDtoPriorityEnumValues;
  static CreateMessageDtoPriorityEnum valueOf(String name) => _$createMessageDtoPriorityEnumValueOf(name);
}

