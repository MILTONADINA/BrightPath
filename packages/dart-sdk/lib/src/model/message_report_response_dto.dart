//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'message_report_response_dto.g.dart';

/// MessageReportResponseDto
///
/// Properties:
/// * [id]
/// * [conversationId]
/// * [messageId]
/// * [purpose]
/// * [reasonCode]
/// * [status] - A report is never a finding; it stays open here
/// * [createdAt]
@BuiltValue()
abstract class MessageReportResponseDto
    implements
        Built<MessageReportResponseDto, MessageReportResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'conversation_id')
  String get conversationId;

  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'purpose')
  MessageReportResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  abuse,  safeguarding,  };

  @BuiltValueField(wireName: r'reason_code')
  MessageReportResponseDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  harassment,  threat,  sexual_content,  safeguarding_concern,  other,  };

  /// A report is never a finding; it stays open here
  @BuiltValueField(wireName: r'status')
  MessageReportResponseDtoStatusEnum get status;
  // enum statusEnum {  open,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  MessageReportResponseDto._();

  factory MessageReportResponseDto([
    void updates(MessageReportResponseDtoBuilder b),
  ]) = _$MessageReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MessageReportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MessageReportResponseDto> get serializer =>
      _$MessageReportResponseDtoSerializer();
}

class _$MessageReportResponseDtoSerializer
    implements PrimitiveSerializer<MessageReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    MessageReportResponseDto,
    _$MessageReportResponseDto,
  ];

  @override
  final String wireName = r'MessageReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MessageReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(MessageReportResponseDtoPurposeEnum),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(MessageReportResponseDtoReasonCodeEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(MessageReportResponseDtoStatusEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MessageReportResponseDto object, {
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
    required MessageReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
                      MessageReportResponseDtoPurposeEnum,
                    ),
                  )
                  as MessageReportResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      MessageReportResponseDtoReasonCodeEnum,
                    ),
                  )
                  as MessageReportResponseDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      MessageReportResponseDtoStatusEnum,
                    ),
                  )
                  as MessageReportResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MessageReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MessageReportResponseDtoBuilder();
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

class MessageReportResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'abuse')
  static const MessageReportResponseDtoPurposeEnum abuse =
      _$messageReportResponseDtoPurposeEnum_abuse;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const MessageReportResponseDtoPurposeEnum safeguarding =
      _$messageReportResponseDtoPurposeEnum_safeguarding;

  static Serializer<MessageReportResponseDtoPurposeEnum> get serializer =>
      _$messageReportResponseDtoPurposeEnumSerializer;

  const MessageReportResponseDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<MessageReportResponseDtoPurposeEnum> get values =>
      _$messageReportResponseDtoPurposeEnumValues;
  static MessageReportResponseDtoPurposeEnum valueOf(String name) =>
      _$messageReportResponseDtoPurposeEnumValueOf(name);
}

class MessageReportResponseDtoReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'harassment')
  static const MessageReportResponseDtoReasonCodeEnum harassment =
      _$messageReportResponseDtoReasonCodeEnum_harassment;
  @BuiltValueEnumConst(wireName: r'threat')
  static const MessageReportResponseDtoReasonCodeEnum threat =
      _$messageReportResponseDtoReasonCodeEnum_threat;
  @BuiltValueEnumConst(wireName: r'sexual_content')
  static const MessageReportResponseDtoReasonCodeEnum sexualContent =
      _$messageReportResponseDtoReasonCodeEnum_sexualContent;
  @BuiltValueEnumConst(wireName: r'safeguarding_concern')
  static const MessageReportResponseDtoReasonCodeEnum safeguardingConcern =
      _$messageReportResponseDtoReasonCodeEnum_safeguardingConcern;
  @BuiltValueEnumConst(wireName: r'other')
  static const MessageReportResponseDtoReasonCodeEnum other =
      _$messageReportResponseDtoReasonCodeEnum_other;

  static Serializer<MessageReportResponseDtoReasonCodeEnum> get serializer =>
      _$messageReportResponseDtoReasonCodeEnumSerializer;

  const MessageReportResponseDtoReasonCodeEnum._(String name) : super(name);

  static BuiltSet<MessageReportResponseDtoReasonCodeEnum> get values =>
      _$messageReportResponseDtoReasonCodeEnumValues;
  static MessageReportResponseDtoReasonCodeEnum valueOf(String name) =>
      _$messageReportResponseDtoReasonCodeEnumValueOf(name);
}

class MessageReportResponseDtoStatusEnum extends EnumClass {
  /// A report is never a finding; it stays open here
  @BuiltValueEnumConst(wireName: r'open')
  static const MessageReportResponseDtoStatusEnum open =
      _$messageReportResponseDtoStatusEnum_open;

  static Serializer<MessageReportResponseDtoStatusEnum> get serializer =>
      _$messageReportResponseDtoStatusEnumSerializer;

  const MessageReportResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<MessageReportResponseDtoStatusEnum> get values =>
      _$messageReportResponseDtoStatusEnumValues;
  static MessageReportResponseDtoStatusEnum valueOf(String name) =>
      _$messageReportResponseDtoStatusEnumValueOf(name);
}
