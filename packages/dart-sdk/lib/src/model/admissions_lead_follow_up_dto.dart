//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_follow_up_dto.g.dart';

/// AdmissionsLeadFollowUpDto
///
/// Properties:
/// * [intentId] - Stable intent identifier
/// * [organizationId] - School leaf organization id
/// * [purpose] - Must equal the lead purpose
/// * [channel] - Must equal the channel the visitor chose
/// * [disposition]
/// * [assignedOwnerId] - Assigned owner; must hold the follow-up capability here
@BuiltValue()
abstract class AdmissionsLeadFollowUpDto
    implements
        Built<AdmissionsLeadFollowUpDto, AdmissionsLeadFollowUpDtoBuilder> {
  /// Stable intent identifier
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Must equal the lead purpose
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Must equal the channel the visitor chose
  @BuiltValueField(wireName: r'channel')
  AdmissionsLeadFollowUpDtoChannelEnum get channel;
  // enum channelEnum {  EMAIL,  PHONE,  SMS,  WHATSAPP,  };

  @BuiltValueField(wireName: r'disposition')
  AdmissionsLeadFollowUpDtoDispositionEnum get disposition;
  // enum dispositionEnum {  CONTACTED,  NO_ANSWER,  PROVIDER_TIMEOUT,  WRONG_RECIPIENT,  OPT_OUT,  APPROVED_FOR_APPLICATION,  NOT_PURSUED,  };

  /// Assigned owner; must hold the follow-up capability here
  @BuiltValueField(wireName: r'assigned_owner_id')
  String get assignedOwnerId;

  AdmissionsLeadFollowUpDto._();

  factory AdmissionsLeadFollowUpDto([
    void updates(AdmissionsLeadFollowUpDtoBuilder b),
  ]) = _$AdmissionsLeadFollowUpDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadFollowUpDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadFollowUpDto> get serializer =>
      _$AdmissionsLeadFollowUpDtoSerializer();
}

class _$AdmissionsLeadFollowUpDtoSerializer
    implements PrimitiveSerializer<AdmissionsLeadFollowUpDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadFollowUpDto,
    _$AdmissionsLeadFollowUpDto,
  ];

  @override
  final String wireName = r'AdmissionsLeadFollowUpDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadFollowUpDto object, {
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
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(AdmissionsLeadFollowUpDtoChannelEnum),
    );
    yield r'disposition';
    yield serializers.serialize(
      object.disposition,
      specifiedType: const FullType(AdmissionsLeadFollowUpDtoDispositionEnum),
    );
    yield r'assigned_owner_id';
    yield serializers.serialize(
      object.assignedOwnerId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadFollowUpDto object, {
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
    required AdmissionsLeadFollowUpDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsLeadFollowUpDtoChannelEnum,
                    ),
                  )
                  as AdmissionsLeadFollowUpDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'disposition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsLeadFollowUpDtoDispositionEnum,
                    ),
                  )
                  as AdmissionsLeadFollowUpDtoDispositionEnum;
          result.disposition = valueDes;
          break;
        case r'assigned_owner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedOwnerId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsLeadFollowUpDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadFollowUpDtoBuilder();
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

class AdmissionsLeadFollowUpDtoChannelEnum extends EnumClass {
  /// Must equal the channel the visitor chose
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const AdmissionsLeadFollowUpDtoChannelEnum EMAIL =
      _$admissionsLeadFollowUpDtoChannelEnum_EMAIL;

  /// Must equal the channel the visitor chose
  @BuiltValueEnumConst(wireName: r'PHONE')
  static const AdmissionsLeadFollowUpDtoChannelEnum PHONE =
      _$admissionsLeadFollowUpDtoChannelEnum_PHONE;

  /// Must equal the channel the visitor chose
  @BuiltValueEnumConst(wireName: r'SMS')
  static const AdmissionsLeadFollowUpDtoChannelEnum SMS =
      _$admissionsLeadFollowUpDtoChannelEnum_SMS;

  /// Must equal the channel the visitor chose
  @BuiltValueEnumConst(wireName: r'WHATSAPP')
  static const AdmissionsLeadFollowUpDtoChannelEnum WHATSAPP =
      _$admissionsLeadFollowUpDtoChannelEnum_WHATSAPP;

  static Serializer<AdmissionsLeadFollowUpDtoChannelEnum> get serializer =>
      _$admissionsLeadFollowUpDtoChannelEnumSerializer;

  const AdmissionsLeadFollowUpDtoChannelEnum._(String name) : super(name);

  static BuiltSet<AdmissionsLeadFollowUpDtoChannelEnum> get values =>
      _$admissionsLeadFollowUpDtoChannelEnumValues;
  static AdmissionsLeadFollowUpDtoChannelEnum valueOf(String name) =>
      _$admissionsLeadFollowUpDtoChannelEnumValueOf(name);
}

class AdmissionsLeadFollowUpDtoDispositionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONTACTED')
  static const AdmissionsLeadFollowUpDtoDispositionEnum CONTACTED =
      _$admissionsLeadFollowUpDtoDispositionEnum_CONTACTED;
  @BuiltValueEnumConst(wireName: r'NO_ANSWER')
  static const AdmissionsLeadFollowUpDtoDispositionEnum NO_ANSWER =
      _$admissionsLeadFollowUpDtoDispositionEnum_NO_ANSWER;
  @BuiltValueEnumConst(wireName: r'PROVIDER_TIMEOUT')
  static const AdmissionsLeadFollowUpDtoDispositionEnum PROVIDER_TIMEOUT =
      _$admissionsLeadFollowUpDtoDispositionEnum_PROVIDER_TIMEOUT;
  @BuiltValueEnumConst(wireName: r'WRONG_RECIPIENT')
  static const AdmissionsLeadFollowUpDtoDispositionEnum WRONG_RECIPIENT =
      _$admissionsLeadFollowUpDtoDispositionEnum_WRONG_RECIPIENT;
  @BuiltValueEnumConst(wireName: r'OPT_OUT')
  static const AdmissionsLeadFollowUpDtoDispositionEnum OPT_OUT =
      _$admissionsLeadFollowUpDtoDispositionEnum_OPT_OUT;
  @BuiltValueEnumConst(wireName: r'APPROVED_FOR_APPLICATION')
  static const AdmissionsLeadFollowUpDtoDispositionEnum
  APPROVED_FOR_APPLICATION =
      _$admissionsLeadFollowUpDtoDispositionEnum_APPROVED_FOR_APPLICATION;
  @BuiltValueEnumConst(wireName: r'NOT_PURSUED')
  static const AdmissionsLeadFollowUpDtoDispositionEnum NOT_PURSUED =
      _$admissionsLeadFollowUpDtoDispositionEnum_NOT_PURSUED;

  static Serializer<AdmissionsLeadFollowUpDtoDispositionEnum> get serializer =>
      _$admissionsLeadFollowUpDtoDispositionEnumSerializer;

  const AdmissionsLeadFollowUpDtoDispositionEnum._(String name) : super(name);

  static BuiltSet<AdmissionsLeadFollowUpDtoDispositionEnum> get values =>
      _$admissionsLeadFollowUpDtoDispositionEnumValues;
  static AdmissionsLeadFollowUpDtoDispositionEnum valueOf(String name) =>
      _$admissionsLeadFollowUpDtoDispositionEnumValueOf(name);
}
