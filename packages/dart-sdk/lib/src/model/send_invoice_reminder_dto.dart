//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_invoice_reminder_dto.g.dart';

/// SendInvoiceReminderDto
///
/// Properties:
/// * [channel] - Delivery channel
/// * [message] - Reminder message body
/// * [subject] - Email subject line
/// * [emails] - Recipient email addresses (email channel only, max 25)
/// * [tenantId] - Deprecated — ignored; tenant from JWT
@BuiltValue()
abstract class SendInvoiceReminderDto
    implements Built<SendInvoiceReminderDto, SendInvoiceReminderDtoBuilder> {
  /// Delivery channel
  @BuiltValueField(wireName: r'channel')
  SendInvoiceReminderDtoChannelEnum? get channel;
  // enum channelEnum {  email,  sms,  whatsapp,  };

  /// Reminder message body
  @BuiltValueField(wireName: r'message')
  String? get message;

  /// Email subject line
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  /// Recipient email addresses (email channel only, max 25)
  @BuiltValueField(wireName: r'emails')
  BuiltList<String>? get emails;

  /// Deprecated — ignored; tenant from JWT
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  SendInvoiceReminderDto._();

  factory SendInvoiceReminderDto([
    void updates(SendInvoiceReminderDtoBuilder b),
  ]) = _$SendInvoiceReminderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendInvoiceReminderDtoBuilder b) =>
      b..channel = SendInvoiceReminderDtoChannelEnum.valueOf('email');

  @BuiltValueSerializer(custom: true)
  static Serializer<SendInvoiceReminderDto> get serializer =>
      _$SendInvoiceReminderDtoSerializer();
}

class _$SendInvoiceReminderDtoSerializer
    implements PrimitiveSerializer<SendInvoiceReminderDto> {
  @override
  final Iterable<Type> types = const [
    SendInvoiceReminderDto,
    _$SendInvoiceReminderDto,
  ];

  @override
  final String wireName = r'SendInvoiceReminderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendInvoiceReminderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.channel != null) {
      yield r'channel';
      yield serializers.serialize(
        object.channel,
        specifiedType: const FullType(SendInvoiceReminderDtoChannelEnum),
      );
    }
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType(String),
      );
    }
    if (object.emails != null) {
      yield r'emails';
      yield serializers.serialize(
        object.emails,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SendInvoiceReminderDto object, {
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
    required SendInvoiceReminderDtoBuilder result,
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
                      SendInvoiceReminderDtoChannelEnum,
                    ),
                  )
                  as SendInvoiceReminderDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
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
        case r'emails':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.emails.replace(valueDes);
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendInvoiceReminderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendInvoiceReminderDtoBuilder();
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

class SendInvoiceReminderDtoChannelEnum extends EnumClass {
  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'email')
  static const SendInvoiceReminderDtoChannelEnum email =
      _$sendInvoiceReminderDtoChannelEnum_email;

  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'sms')
  static const SendInvoiceReminderDtoChannelEnum sms =
      _$sendInvoiceReminderDtoChannelEnum_sms;

  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const SendInvoiceReminderDtoChannelEnum whatsapp =
      _$sendInvoiceReminderDtoChannelEnum_whatsapp;

  static Serializer<SendInvoiceReminderDtoChannelEnum> get serializer =>
      _$sendInvoiceReminderDtoChannelEnumSerializer;

  const SendInvoiceReminderDtoChannelEnum._(String name) : super(name);

  static BuiltSet<SendInvoiceReminderDtoChannelEnum> get values =>
      _$sendInvoiceReminderDtoChannelEnumValues;
  static SendInvoiceReminderDtoChannelEnum valueOf(String name) =>
      _$sendInvoiceReminderDtoChannelEnumValueOf(name);
}
