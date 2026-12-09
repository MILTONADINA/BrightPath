//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_event_reminder_dto.g.dart';

/// CreateEventReminderDto
///
/// Properties:
/// * [remindAt] - When to fire the reminder
/// * [channel] - Delivery channel
@BuiltValue()
abstract class CreateEventReminderDto
    implements Built<CreateEventReminderDto, CreateEventReminderDtoBuilder> {
  /// When to fire the reminder
  @BuiltValueField(wireName: r'remindAt')
  String get remindAt;

  /// Delivery channel
  @BuiltValueField(wireName: r'channel')
  CreateEventReminderDtoChannelEnum get channel;
  // enum channelEnum {  email,  sms,  push,  };

  CreateEventReminderDto._();

  factory CreateEventReminderDto([
    void updates(CreateEventReminderDtoBuilder b),
  ]) = _$CreateEventReminderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEventReminderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEventReminderDto> get serializer =>
      _$CreateEventReminderDtoSerializer();
}

class _$CreateEventReminderDtoSerializer
    implements PrimitiveSerializer<CreateEventReminderDto> {
  @override
  final Iterable<Type> types = const [
    CreateEventReminderDto,
    _$CreateEventReminderDto,
  ];

  @override
  final String wireName = r'CreateEventReminderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEventReminderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'remindAt';
    yield serializers.serialize(
      object.remindAt,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(CreateEventReminderDtoChannelEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEventReminderDto object, {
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
    required CreateEventReminderDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'remindAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.remindAt = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateEventReminderDtoChannelEnum,
                    ),
                  )
                  as CreateEventReminderDtoChannelEnum;
          result.channel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEventReminderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEventReminderDtoBuilder();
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

class CreateEventReminderDtoChannelEnum extends EnumClass {
  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'email')
  static const CreateEventReminderDtoChannelEnum email =
      _$createEventReminderDtoChannelEnum_email;

  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'sms')
  static const CreateEventReminderDtoChannelEnum sms =
      _$createEventReminderDtoChannelEnum_sms;

  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'push')
  static const CreateEventReminderDtoChannelEnum push =
      _$createEventReminderDtoChannelEnum_push;

  static Serializer<CreateEventReminderDtoChannelEnum> get serializer =>
      _$createEventReminderDtoChannelEnumSerializer;

  const CreateEventReminderDtoChannelEnum._(String name) : super(name);

  static BuiltSet<CreateEventReminderDtoChannelEnum> get values =>
      _$createEventReminderDtoChannelEnumValues;
  static CreateEventReminderDtoChannelEnum valueOf(String name) =>
      _$createEventReminderDtoChannelEnumValueOf(name);
}
