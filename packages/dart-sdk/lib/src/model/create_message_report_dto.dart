//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_message_report_dto.g.dart';

/// CreateMessageReportDto
///
/// Properties:
/// * [intentId] - Idempotency key for this report
/// * [conversationId] - Conversation of the reported message
/// * [messageId] - The reported message
/// * [purpose]
/// * [reasonCode]
@BuiltValue()
abstract class CreateMessageReportDto
    implements Built<CreateMessageReportDto, CreateMessageReportDtoBuilder> {
  /// Idempotency key for this report
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Conversation of the reported message
  @BuiltValueField(wireName: r'conversation_id')
  String get conversationId;

  /// The reported message
  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'purpose')
  CreateMessageReportDtoPurposeEnum get purpose;
  // enum purposeEnum {  abuse,  safeguarding,  };

  @BuiltValueField(wireName: r'reason_code')
  CreateMessageReportDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  harassment,  threat,  sexual_content,  safeguarding_concern,  other,  };

  CreateMessageReportDto._();

  factory CreateMessageReportDto([
    void updates(CreateMessageReportDtoBuilder b),
  ]) = _$CreateMessageReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMessageReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMessageReportDto> get serializer =>
      _$CreateMessageReportDtoSerializer();
}

class _$CreateMessageReportDtoSerializer
    implements PrimitiveSerializer<CreateMessageReportDto> {
  @override
  final Iterable<Type> types = const [
    CreateMessageReportDto,
    _$CreateMessageReportDto,
  ];

  @override
  final String wireName = r'CreateMessageReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMessageReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'conversation_id';
    yield serializers.serialize(
      object.conversationId,
      specifiedType: const FullType(String),
    );
    yield r'message_id';
    yield serializers.serialize(
      object.messageId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CreateMessageReportDtoPurposeEnum),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(CreateMessageReportDtoReasonCodeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMessageReportDto object, {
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
    required CreateMessageReportDtoBuilder result,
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
        case r'conversation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conversationId = valueDes;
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateMessageReportDtoPurposeEnum,
                    ),
                  )
                  as CreateMessageReportDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateMessageReportDtoReasonCodeEnum,
                    ),
                  )
                  as CreateMessageReportDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMessageReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMessageReportDtoBuilder();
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

class CreateMessageReportDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'abuse')
  static const CreateMessageReportDtoPurposeEnum abuse =
      _$createMessageReportDtoPurposeEnum_abuse;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const CreateMessageReportDtoPurposeEnum safeguarding =
      _$createMessageReportDtoPurposeEnum_safeguarding;

  static Serializer<CreateMessageReportDtoPurposeEnum> get serializer =>
      _$createMessageReportDtoPurposeEnumSerializer;

  const CreateMessageReportDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CreateMessageReportDtoPurposeEnum> get values =>
      _$createMessageReportDtoPurposeEnumValues;
  static CreateMessageReportDtoPurposeEnum valueOf(String name) =>
      _$createMessageReportDtoPurposeEnumValueOf(name);
}

class CreateMessageReportDtoReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'harassment')
  static const CreateMessageReportDtoReasonCodeEnum harassment =
      _$createMessageReportDtoReasonCodeEnum_harassment;
  @BuiltValueEnumConst(wireName: r'threat')
  static const CreateMessageReportDtoReasonCodeEnum threat =
      _$createMessageReportDtoReasonCodeEnum_threat;
  @BuiltValueEnumConst(wireName: r'sexual_content')
  static const CreateMessageReportDtoReasonCodeEnum sexualContent =
      _$createMessageReportDtoReasonCodeEnum_sexualContent;
  @BuiltValueEnumConst(wireName: r'safeguarding_concern')
  static const CreateMessageReportDtoReasonCodeEnum safeguardingConcern =
      _$createMessageReportDtoReasonCodeEnum_safeguardingConcern;
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateMessageReportDtoReasonCodeEnum other =
      _$createMessageReportDtoReasonCodeEnum_other;

  static Serializer<CreateMessageReportDtoReasonCodeEnum> get serializer =>
      _$createMessageReportDtoReasonCodeEnumSerializer;

  const CreateMessageReportDtoReasonCodeEnum._(String name) : super(name);

  static BuiltSet<CreateMessageReportDtoReasonCodeEnum> get values =>
      _$createMessageReportDtoReasonCodeEnumValues;
  static CreateMessageReportDtoReasonCodeEnum valueOf(String name) =>
      _$createMessageReportDtoReasonCodeEnumValueOf(name);
}
