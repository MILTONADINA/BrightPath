//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/sms_recipient_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_sms_dto.g.dart';

/// SendSmsDto
///
/// Properties:
/// * [recipients] - List of SMS recipients (max 100)
/// * [message] - SMS message content (max 1600 chars)
/// * [senderId] - Sender ID for the SMS
@BuiltValue()
abstract class SendSmsDto implements Built<SendSmsDto, SendSmsDtoBuilder> {
  /// List of SMS recipients (max 100)
  @BuiltValueField(wireName: r'recipients')
  BuiltList<SmsRecipientDto> get recipients;

  /// SMS message content (max 1600 chars)
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Sender ID for the SMS
  @BuiltValueField(wireName: r'senderId')
  String? get senderId;

  SendSmsDto._();

  factory SendSmsDto([void updates(SendSmsDtoBuilder b)]) = _$SendSmsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendSmsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendSmsDto> get serializer => _$SendSmsDtoSerializer();
}

class _$SendSmsDtoSerializer implements PrimitiveSerializer<SendSmsDto> {
  @override
  final Iterable<Type> types = const [SendSmsDto, _$SendSmsDto];

  @override
  final String wireName = r'SendSmsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendSmsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipients';
    yield serializers.serialize(
      object.recipients,
      specifiedType: const FullType(BuiltList, [FullType(SmsRecipientDto)]),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.senderId != null) {
      yield r'senderId';
      yield serializers.serialize(
        object.senderId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SendSmsDto object, {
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
    required SendSmsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipients':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SmsRecipientDto),
                    ]),
                  )
                  as BuiltList<SmsRecipientDto>;
          result.recipients.replace(valueDes);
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
        case r'senderId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.senderId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendSmsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendSmsDtoBuilder();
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
