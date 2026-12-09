//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_fee_reminder_rule_dto.g.dart';

/// UpdateFeeReminderRuleDto
///
/// Properties:
/// * [name]
/// * [triggerType]
/// * [daysOffset]
/// * [messageTemplateId]
/// * [channels]
/// * [isEnabled]
@BuiltValue()
abstract class UpdateFeeReminderRuleDto
    implements
        Built<UpdateFeeReminderRuleDto, UpdateFeeReminderRuleDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'trigger_type')
  UpdateFeeReminderRuleDtoTriggerTypeEnum? get triggerType;
  // enum triggerTypeEnum {  before_due,  on_due,  after_due,  };

  @BuiltValueField(wireName: r'days_offset')
  num? get daysOffset;

  @BuiltValueField(wireName: r'message_template_id')
  String? get messageTemplateId;

  @BuiltValueField(wireName: r'channels')
  BuiltList<UpdateFeeReminderRuleDtoChannelsEnum>? get channels;
  // enum channelsEnum {  email,  sms,  whatsapp,  };

  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  UpdateFeeReminderRuleDto._();

  factory UpdateFeeReminderRuleDto([
    void updates(UpdateFeeReminderRuleDtoBuilder b),
  ]) = _$UpdateFeeReminderRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateFeeReminderRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateFeeReminderRuleDto> get serializer =>
      _$UpdateFeeReminderRuleDtoSerializer();
}

class _$UpdateFeeReminderRuleDtoSerializer
    implements PrimitiveSerializer<UpdateFeeReminderRuleDto> {
  @override
  final Iterable<Type> types = const [
    UpdateFeeReminderRuleDto,
    _$UpdateFeeReminderRuleDto,
  ];

  @override
  final String wireName = r'UpdateFeeReminderRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateFeeReminderRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.triggerType != null) {
      yield r'trigger_type';
      yield serializers.serialize(
        object.triggerType,
        specifiedType: const FullType(UpdateFeeReminderRuleDtoTriggerTypeEnum),
      );
    }
    if (object.daysOffset != null) {
      yield r'days_offset';
      yield serializers.serialize(
        object.daysOffset,
        specifiedType: const FullType(num),
      );
    }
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
          FullType(UpdateFeeReminderRuleDtoChannelsEnum),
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
    UpdateFeeReminderRuleDto object, {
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
    required UpdateFeeReminderRuleDtoBuilder result,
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
                      UpdateFeeReminderRuleDtoTriggerTypeEnum,
                    ),
                  )
                  as UpdateFeeReminderRuleDtoTriggerTypeEnum;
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
                      FullType(UpdateFeeReminderRuleDtoChannelsEnum),
                    ]),
                  )
                  as BuiltList<UpdateFeeReminderRuleDtoChannelsEnum>;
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
  UpdateFeeReminderRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateFeeReminderRuleDtoBuilder();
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

class UpdateFeeReminderRuleDtoTriggerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'before_due')
  static const UpdateFeeReminderRuleDtoTriggerTypeEnum beforeDue =
      _$updateFeeReminderRuleDtoTriggerTypeEnum_beforeDue;
  @BuiltValueEnumConst(wireName: r'on_due')
  static const UpdateFeeReminderRuleDtoTriggerTypeEnum onDue =
      _$updateFeeReminderRuleDtoTriggerTypeEnum_onDue;
  @BuiltValueEnumConst(wireName: r'after_due')
  static const UpdateFeeReminderRuleDtoTriggerTypeEnum afterDue =
      _$updateFeeReminderRuleDtoTriggerTypeEnum_afterDue;

  static Serializer<UpdateFeeReminderRuleDtoTriggerTypeEnum> get serializer =>
      _$updateFeeReminderRuleDtoTriggerTypeEnumSerializer;

  const UpdateFeeReminderRuleDtoTriggerTypeEnum._(String name) : super(name);

  static BuiltSet<UpdateFeeReminderRuleDtoTriggerTypeEnum> get values =>
      _$updateFeeReminderRuleDtoTriggerTypeEnumValues;
  static UpdateFeeReminderRuleDtoTriggerTypeEnum valueOf(String name) =>
      _$updateFeeReminderRuleDtoTriggerTypeEnumValueOf(name);
}

class UpdateFeeReminderRuleDtoChannelsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const UpdateFeeReminderRuleDtoChannelsEnum email =
      _$updateFeeReminderRuleDtoChannelsEnum_email;
  @BuiltValueEnumConst(wireName: r'sms')
  static const UpdateFeeReminderRuleDtoChannelsEnum sms =
      _$updateFeeReminderRuleDtoChannelsEnum_sms;
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const UpdateFeeReminderRuleDtoChannelsEnum whatsapp =
      _$updateFeeReminderRuleDtoChannelsEnum_whatsapp;

  static Serializer<UpdateFeeReminderRuleDtoChannelsEnum> get serializer =>
      _$updateFeeReminderRuleDtoChannelsEnumSerializer;

  const UpdateFeeReminderRuleDtoChannelsEnum._(String name) : super(name);

  static BuiltSet<UpdateFeeReminderRuleDtoChannelsEnum> get values =>
      _$updateFeeReminderRuleDtoChannelsEnumValues;
  static UpdateFeeReminderRuleDtoChannelsEnum valueOf(String name) =>
      _$updateFeeReminderRuleDtoChannelsEnumValueOf(name);
}
