//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_reminder_rule_response_dto.g.dart';

/// FeeReminderRuleResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [name]
/// * [triggerType]
/// * [daysOffset]
/// * [messageTemplateId]
/// * [channels]
/// * [isEnabled]
/// * [createdAt]
@BuiltValue()
abstract class FeeReminderRuleResponseDto
    implements
        Built<FeeReminderRuleResponseDto, FeeReminderRuleResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'trigger_type')
  FeeReminderRuleResponseDtoTriggerTypeEnum get triggerType;
  // enum triggerTypeEnum {  before_due,  on_due,  after_due,  };

  @BuiltValueField(wireName: r'days_offset')
  num get daysOffset;

  @BuiltValueField(wireName: r'message_template_id')
  String? get messageTemplateId;

  @BuiltValueField(wireName: r'channels')
  BuiltList<FeeReminderRuleResponseDtoChannelsEnum> get channels;
  // enum channelsEnum {  email,  sms,  whatsapp,  };

  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  FeeReminderRuleResponseDto._();

  factory FeeReminderRuleResponseDto([
    void updates(FeeReminderRuleResponseDtoBuilder b),
  ]) = _$FeeReminderRuleResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeeReminderRuleResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeeReminderRuleResponseDto> get serializer =>
      _$FeeReminderRuleResponseDtoSerializer();
}

class _$FeeReminderRuleResponseDtoSerializer
    implements PrimitiveSerializer<FeeReminderRuleResponseDto> {
  @override
  final Iterable<Type> types = const [
    FeeReminderRuleResponseDto,
    _$FeeReminderRuleResponseDto,
  ];

  @override
  final String wireName = r'FeeReminderRuleResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeeReminderRuleResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'trigger_type';
    yield serializers.serialize(
      object.triggerType,
      specifiedType: const FullType(FeeReminderRuleResponseDtoTriggerTypeEnum),
    );
    yield r'days_offset';
    yield serializers.serialize(
      object.daysOffset,
      specifiedType: const FullType(num),
    );
    if (object.messageTemplateId != null) {
      yield r'message_template_id';
      yield serializers.serialize(
        object.messageTemplateId,
        specifiedType: const FullType(String),
      );
    }
    yield r'channels';
    yield serializers.serialize(
      object.channels,
      specifiedType: const FullType(BuiltList, [
        FullType(FeeReminderRuleResponseDtoChannelsEnum),
      ]),
    );
    yield r'is_enabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeeReminderRuleResponseDto object, {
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
    required FeeReminderRuleResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'trigger_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FeeReminderRuleResponseDtoTriggerTypeEnum,
                    ),
                  )
                  as FeeReminderRuleResponseDtoTriggerTypeEnum;
          result.triggerType = valueDes;
          break;
        case r'days_offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.daysOffset = valueDes;
          break;
        case r'message_template_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageTemplateId = valueDes;
          break;
        case r'channels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FeeReminderRuleResponseDtoChannelsEnum),
                    ]),
                  )
                  as BuiltList<FeeReminderRuleResponseDtoChannelsEnum>;
          result.channels.replace(valueDes);
          break;
        case r'is_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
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
  FeeReminderRuleResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeeReminderRuleResponseDtoBuilder();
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

class FeeReminderRuleResponseDtoTriggerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'before_due')
  static const FeeReminderRuleResponseDtoTriggerTypeEnum beforeDue =
      _$feeReminderRuleResponseDtoTriggerTypeEnum_beforeDue;
  @BuiltValueEnumConst(wireName: r'on_due')
  static const FeeReminderRuleResponseDtoTriggerTypeEnum onDue =
      _$feeReminderRuleResponseDtoTriggerTypeEnum_onDue;
  @BuiltValueEnumConst(wireName: r'after_due')
  static const FeeReminderRuleResponseDtoTriggerTypeEnum afterDue =
      _$feeReminderRuleResponseDtoTriggerTypeEnum_afterDue;

  static Serializer<FeeReminderRuleResponseDtoTriggerTypeEnum> get serializer =>
      _$feeReminderRuleResponseDtoTriggerTypeEnumSerializer;

  const FeeReminderRuleResponseDtoTriggerTypeEnum._(String name) : super(name);

  static BuiltSet<FeeReminderRuleResponseDtoTriggerTypeEnum> get values =>
      _$feeReminderRuleResponseDtoTriggerTypeEnumValues;
  static FeeReminderRuleResponseDtoTriggerTypeEnum valueOf(String name) =>
      _$feeReminderRuleResponseDtoTriggerTypeEnumValueOf(name);
}

class FeeReminderRuleResponseDtoChannelsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const FeeReminderRuleResponseDtoChannelsEnum email =
      _$feeReminderRuleResponseDtoChannelsEnum_email;
  @BuiltValueEnumConst(wireName: r'sms')
  static const FeeReminderRuleResponseDtoChannelsEnum sms =
      _$feeReminderRuleResponseDtoChannelsEnum_sms;
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const FeeReminderRuleResponseDtoChannelsEnum whatsapp =
      _$feeReminderRuleResponseDtoChannelsEnum_whatsapp;

  static Serializer<FeeReminderRuleResponseDtoChannelsEnum> get serializer =>
      _$feeReminderRuleResponseDtoChannelsEnumSerializer;

  const FeeReminderRuleResponseDtoChannelsEnum._(String name) : super(name);

  static BuiltSet<FeeReminderRuleResponseDtoChannelsEnum> get values =>
      _$feeReminderRuleResponseDtoChannelsEnumValues;
  static FeeReminderRuleResponseDtoChannelsEnum valueOf(String name) =>
      _$feeReminderRuleResponseDtoChannelsEnumValueOf(name);
}
