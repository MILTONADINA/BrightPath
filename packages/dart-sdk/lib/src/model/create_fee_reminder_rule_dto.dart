//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_fee_reminder_rule_dto.g.dart';

/// CreateFeeReminderRuleDto
///
/// Properties:
/// * [name]
/// * [triggerType]
/// * [daysOffset]
/// * [messageTemplateId]
/// * [channels]
/// * [isEnabled]
@BuiltValue()
abstract class CreateFeeReminderRuleDto
    implements
        Built<CreateFeeReminderRuleDto, CreateFeeReminderRuleDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'trigger_type')
  CreateFeeReminderRuleDtoTriggerTypeEnum get triggerType;
  // enum triggerTypeEnum {  before_due,  on_due,  after_due,  };

  @BuiltValueField(wireName: r'days_offset')
  num get daysOffset;

  @BuiltValueField(wireName: r'message_template_id')
  String? get messageTemplateId;

  @BuiltValueField(wireName: r'channels')
  BuiltList<CreateFeeReminderRuleDtoChannelsEnum>? get channels;
  // enum channelsEnum {  email,  sms,  whatsapp,  };

  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  CreateFeeReminderRuleDto._();

  factory CreateFeeReminderRuleDto([
    void updates(CreateFeeReminderRuleDtoBuilder b),
  ]) = _$CreateFeeReminderRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateFeeReminderRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateFeeReminderRuleDto> get serializer =>
      _$CreateFeeReminderRuleDtoSerializer();
}

class _$CreateFeeReminderRuleDtoSerializer
    implements PrimitiveSerializer<CreateFeeReminderRuleDto> {
  @override
  final Iterable<Type> types = const [
    CreateFeeReminderRuleDto,
    _$CreateFeeReminderRuleDto,
  ];

  @override
  final String wireName = r'CreateFeeReminderRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateFeeReminderRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'trigger_type';
    yield serializers.serialize(
      object.triggerType,
      specifiedType: const FullType(CreateFeeReminderRuleDtoTriggerTypeEnum),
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
    if (object.channels != null) {
      yield r'channels';
      yield serializers.serialize(
        object.channels,
        specifiedType: const FullType(BuiltList, [
          FullType(CreateFeeReminderRuleDtoChannelsEnum),
        ]),
      );
    }
    if (object.isEnabled != null) {
      yield r'is_enabled';
      yield serializers.serialize(
        object.isEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateFeeReminderRuleDto object, {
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
    required CreateFeeReminderRuleDtoBuilder result,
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
        case r'trigger_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateFeeReminderRuleDtoTriggerTypeEnum,
                    ),
                  )
                  as CreateFeeReminderRuleDtoTriggerTypeEnum;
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
                      FullType(CreateFeeReminderRuleDtoChannelsEnum),
                    ]),
                  )
                  as BuiltList<CreateFeeReminderRuleDtoChannelsEnum>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateFeeReminderRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateFeeReminderRuleDtoBuilder();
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

class CreateFeeReminderRuleDtoTriggerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'before_due')
  static const CreateFeeReminderRuleDtoTriggerTypeEnum beforeDue =
      _$createFeeReminderRuleDtoTriggerTypeEnum_beforeDue;
  @BuiltValueEnumConst(wireName: r'on_due')
  static const CreateFeeReminderRuleDtoTriggerTypeEnum onDue =
      _$createFeeReminderRuleDtoTriggerTypeEnum_onDue;
  @BuiltValueEnumConst(wireName: r'after_due')
  static const CreateFeeReminderRuleDtoTriggerTypeEnum afterDue =
      _$createFeeReminderRuleDtoTriggerTypeEnum_afterDue;

  static Serializer<CreateFeeReminderRuleDtoTriggerTypeEnum> get serializer =>
      _$createFeeReminderRuleDtoTriggerTypeEnumSerializer;

  const CreateFeeReminderRuleDtoTriggerTypeEnum._(String name) : super(name);

  static BuiltSet<CreateFeeReminderRuleDtoTriggerTypeEnum> get values =>
      _$createFeeReminderRuleDtoTriggerTypeEnumValues;
  static CreateFeeReminderRuleDtoTriggerTypeEnum valueOf(String name) =>
      _$createFeeReminderRuleDtoTriggerTypeEnumValueOf(name);
}

class CreateFeeReminderRuleDtoChannelsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const CreateFeeReminderRuleDtoChannelsEnum email =
      _$createFeeReminderRuleDtoChannelsEnum_email;
  @BuiltValueEnumConst(wireName: r'sms')
  static const CreateFeeReminderRuleDtoChannelsEnum sms =
      _$createFeeReminderRuleDtoChannelsEnum_sms;
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const CreateFeeReminderRuleDtoChannelsEnum whatsapp =
      _$createFeeReminderRuleDtoChannelsEnum_whatsapp;

  static Serializer<CreateFeeReminderRuleDtoChannelsEnum> get serializer =>
      _$createFeeReminderRuleDtoChannelsEnumSerializer;

  const CreateFeeReminderRuleDtoChannelsEnum._(String name) : super(name);

  static BuiltSet<CreateFeeReminderRuleDtoChannelsEnum> get values =>
      _$createFeeReminderRuleDtoChannelsEnumValues;
  static CreateFeeReminderRuleDtoChannelsEnum valueOf(String name) =>
      _$createFeeReminderRuleDtoChannelsEnumValueOf(name);
}
