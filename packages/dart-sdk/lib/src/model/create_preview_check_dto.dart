//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_preview_check_dto.g.dart';

/// CreatePreviewCheckDto
///
/// Properties:
/// * [intentId] - Idempotency intent id
/// * [organizationId] - School the message is sent for
/// * [channel]
/// * [subject] - Email subject. Required for the email channel.
/// * [body]
@BuiltValue()
abstract class CreatePreviewCheckDto
    implements Built<CreatePreviewCheckDto, CreatePreviewCheckDtoBuilder> {
  /// Idempotency intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School the message is sent for
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'channel')
  CreatePreviewCheckDtoChannelEnum get channel;
  // enum channelEnum {  email,  sms,  };

  /// Email subject. Required for the email channel.
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  @BuiltValueField(wireName: r'body')
  String get body;

  CreatePreviewCheckDto._();

  factory CreatePreviewCheckDto([
    void updates(CreatePreviewCheckDtoBuilder b),
  ]) = _$CreatePreviewCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePreviewCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePreviewCheckDto> get serializer =>
      _$CreatePreviewCheckDtoSerializer();
}

class _$CreatePreviewCheckDtoSerializer
    implements PrimitiveSerializer<CreatePreviewCheckDto> {
  @override
  final Iterable<Type> types = const [
    CreatePreviewCheckDto,
    _$CreatePreviewCheckDto,
  ];

  @override
  final String wireName = r'CreatePreviewCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePreviewCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(CreatePreviewCheckDtoChannelEnum),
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
    CreatePreviewCheckDto object, {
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
    required CreatePreviewCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreatePreviewCheckDtoChannelEnum,
                    ),
                  )
                  as CreatePreviewCheckDtoChannelEnum;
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
  CreatePreviewCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePreviewCheckDtoBuilder();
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

class CreatePreviewCheckDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const CreatePreviewCheckDtoChannelEnum email =
      _$createPreviewCheckDtoChannelEnum_email;
  @BuiltValueEnumConst(wireName: r'sms')
  static const CreatePreviewCheckDtoChannelEnum sms =
      _$createPreviewCheckDtoChannelEnum_sms;

  static Serializer<CreatePreviewCheckDtoChannelEnum> get serializer =>
      _$createPreviewCheckDtoChannelEnumSerializer;

  const CreatePreviewCheckDtoChannelEnum._(String name) : super(name);

  static BuiltSet<CreatePreviewCheckDtoChannelEnum> get values =>
      _$createPreviewCheckDtoChannelEnumValues;
  static CreatePreviewCheckDtoChannelEnum valueOf(String name) =>
      _$createPreviewCheckDtoChannelEnumValueOf(name);
}
