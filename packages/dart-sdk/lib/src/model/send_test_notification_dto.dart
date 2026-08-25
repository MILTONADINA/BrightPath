//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_test_notification_dto.g.dart';

/// SendTestNotificationDto
///
/// Properties:
/// * [channel] - Channel to test
/// * [subject] - Subject line for the test
/// * [body] - Body of the test message
@BuiltValue()
abstract class SendTestNotificationDto
    implements Built<SendTestNotificationDto, SendTestNotificationDtoBuilder> {
  /// Channel to test
  @BuiltValueField(wireName: r'channel')
  SendTestNotificationDtoChannelEnum get channel;
  // enum channelEnum {  email,  sms,  push,  in_app,  };

  /// Subject line for the test
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  /// Body of the test message
  @BuiltValueField(wireName: r'body')
  String get body;

  SendTestNotificationDto._();

  factory SendTestNotificationDto([
    void updates(SendTestNotificationDtoBuilder b),
  ]) = _$SendTestNotificationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendTestNotificationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendTestNotificationDto> get serializer =>
      _$SendTestNotificationDtoSerializer();
}

class _$SendTestNotificationDtoSerializer
    implements PrimitiveSerializer<SendTestNotificationDto> {
  @override
  final Iterable<Type> types = const [
    SendTestNotificationDto,
    _$SendTestNotificationDto,
  ];

  @override
  final String wireName = r'SendTestNotificationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendTestNotificationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(SendTestNotificationDtoChannelEnum),
    );
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType(String),
      );
    }
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SendTestNotificationDto object, {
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
    required SendTestNotificationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SendTestNotificationDtoChannelEnum,
                    ),
                  )
                  as SendTestNotificationDtoChannelEnum;
          result.channel = valueDes;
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
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendTestNotificationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendTestNotificationDtoBuilder();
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

class SendTestNotificationDtoChannelEnum extends EnumClass {
  /// Channel to test
  @BuiltValueEnumConst(wireName: r'email')
  static const SendTestNotificationDtoChannelEnum email =
      _$sendTestNotificationDtoChannelEnum_email;

  /// Channel to test
  @BuiltValueEnumConst(wireName: r'sms')
  static const SendTestNotificationDtoChannelEnum sms =
      _$sendTestNotificationDtoChannelEnum_sms;

  /// Channel to test
  @BuiltValueEnumConst(wireName: r'push')
  static const SendTestNotificationDtoChannelEnum push =
      _$sendTestNotificationDtoChannelEnum_push;

  /// Channel to test
  @BuiltValueEnumConst(wireName: r'in_app')
  static const SendTestNotificationDtoChannelEnum inApp =
      _$sendTestNotificationDtoChannelEnum_inApp;

  static Serializer<SendTestNotificationDtoChannelEnum> get serializer =>
      _$sendTestNotificationDtoChannelEnumSerializer;

  const SendTestNotificationDtoChannelEnum._(String name) : super(name);

  static BuiltSet<SendTestNotificationDtoChannelEnum> get values =>
      _$sendTestNotificationDtoChannelEnumValues;
  static SendTestNotificationDtoChannelEnum valueOf(String name) =>
      _$sendTestNotificationDtoChannelEnumValueOf(name);
}
