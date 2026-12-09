//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_notification_template_dto.g.dart';

/// UpsertNotificationTemplateDto
///
/// Properties:
/// * [name] - Template name (unique per tenant)
/// * [channel] - Delivery channel
/// * [subject] - Subject line (email/push)
/// * [body] - Template body
@BuiltValue()
abstract class UpsertNotificationTemplateDto
    implements
        Built<
          UpsertNotificationTemplateDto,
          UpsertNotificationTemplateDtoBuilder
        > {
  /// Template name (unique per tenant)
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Delivery channel
  @BuiltValueField(wireName: r'channel')
  UpsertNotificationTemplateDtoChannelEnum get channel;
  // enum channelEnum {  email,  sms,  push,  in_app,  };

  /// Subject line (email/push)
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  /// Template body
  @BuiltValueField(wireName: r'body')
  String get body;

  UpsertNotificationTemplateDto._();

  factory UpsertNotificationTemplateDto([
    void updates(UpsertNotificationTemplateDtoBuilder b),
  ]) = _$UpsertNotificationTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertNotificationTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertNotificationTemplateDto> get serializer =>
      _$UpsertNotificationTemplateDtoSerializer();
}

class _$UpsertNotificationTemplateDtoSerializer
    implements PrimitiveSerializer<UpsertNotificationTemplateDto> {
  @override
  final Iterable<Type> types = const [
    UpsertNotificationTemplateDto,
    _$UpsertNotificationTemplateDto,
  ];

  @override
  final String wireName = r'UpsertNotificationTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertNotificationTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(UpsertNotificationTemplateDtoChannelEnum),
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
    UpsertNotificationTemplateDto object, {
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
    required UpsertNotificationTemplateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpsertNotificationTemplateDtoChannelEnum,
                    ),
                  )
                  as UpsertNotificationTemplateDtoChannelEnum;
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
  UpsertNotificationTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertNotificationTemplateDtoBuilder();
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

class UpsertNotificationTemplateDtoChannelEnum extends EnumClass {
  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'email')
  static const UpsertNotificationTemplateDtoChannelEnum email =
      _$upsertNotificationTemplateDtoChannelEnum_email;

  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'sms')
  static const UpsertNotificationTemplateDtoChannelEnum sms =
      _$upsertNotificationTemplateDtoChannelEnum_sms;

  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'push')
  static const UpsertNotificationTemplateDtoChannelEnum push =
      _$upsertNotificationTemplateDtoChannelEnum_push;

  /// Delivery channel
  @BuiltValueEnumConst(wireName: r'in_app')
  static const UpsertNotificationTemplateDtoChannelEnum inApp =
      _$upsertNotificationTemplateDtoChannelEnum_inApp;

  static Serializer<UpsertNotificationTemplateDtoChannelEnum> get serializer =>
      _$upsertNotificationTemplateDtoChannelEnumSerializer;

  const UpsertNotificationTemplateDtoChannelEnum._(String name) : super(name);

  static BuiltSet<UpsertNotificationTemplateDtoChannelEnum> get values =>
      _$upsertNotificationTemplateDtoChannelEnumValues;
  static UpsertNotificationTemplateDtoChannelEnum valueOf(String name) =>
      _$upsertNotificationTemplateDtoChannelEnumValueOf(name);
}
