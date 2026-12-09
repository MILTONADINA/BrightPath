//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_preference_set_dto.g.dart';

/// CommPreferenceSetDto
///
/// Properties:
/// * [intentId] - Idempotency key for this preference change
/// * [personRef] - The person (guardian id) whose preference this is
/// * [purpose]
/// * [channel]
/// * [state] - opted_out withdraws consent; opted_in re-subscribes
/// * [effectiveAt] - When the preference takes effect (ISO 8601); defaults to now and may not be in the past
@BuiltValue()
abstract class CommPreferenceSetDto
    implements Built<CommPreferenceSetDto, CommPreferenceSetDtoBuilder> {
  /// Idempotency key for this preference change
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The person (guardian id) whose preference this is
  @BuiltValueField(wireName: r'person_ref')
  String get personRef;

  @BuiltValueField(wireName: r'purpose')
  CommPreferenceSetDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  @BuiltValueField(wireName: r'channel')
  CommPreferenceSetDtoChannelEnum get channel;
  // enum channelEnum {  sms,  };

  /// opted_out withdraws consent; opted_in re-subscribes
  @BuiltValueField(wireName: r'state')
  CommPreferenceSetDtoStateEnum get state;
  // enum stateEnum {  opted_in,  opted_out,  };

  /// When the preference takes effect (ISO 8601); defaults to now and may not be in the past
  @BuiltValueField(wireName: r'effective_at')
  String? get effectiveAt;

  CommPreferenceSetDto._();

  factory CommPreferenceSetDto([void updates(CommPreferenceSetDtoBuilder b)]) =
      _$CommPreferenceSetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommPreferenceSetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommPreferenceSetDto> get serializer =>
      _$CommPreferenceSetDtoSerializer();
}

class _$CommPreferenceSetDtoSerializer
    implements PrimitiveSerializer<CommPreferenceSetDto> {
  @override
  final Iterable<Type> types = const [
    CommPreferenceSetDto,
    _$CommPreferenceSetDto,
  ];

  @override
  final String wireName = r'CommPreferenceSetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommPreferenceSetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'person_ref';
    yield serializers.serialize(
      object.personRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CommPreferenceSetDtoPurposeEnum),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(CommPreferenceSetDtoChannelEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CommPreferenceSetDtoStateEnum),
    );
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommPreferenceSetDto object, {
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
    required CommPreferenceSetDtoBuilder result,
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
        case r'person_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.personRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommPreferenceSetDtoPurposeEnum,
                    ),
                  )
                  as CommPreferenceSetDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommPreferenceSetDtoChannelEnum,
                    ),
                  )
                  as CommPreferenceSetDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommPreferenceSetDtoStateEnum,
                    ),
                  )
                  as CommPreferenceSetDtoStateEnum;
          result.state = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommPreferenceSetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommPreferenceSetDtoBuilder();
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

class CommPreferenceSetDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const CommPreferenceSetDtoPurposeEnum guardianMessaging =
      _$commPreferenceSetDtoPurposeEnum_guardianMessaging;
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const CommPreferenceSetDtoPurposeEnum payerNotices =
      _$commPreferenceSetDtoPurposeEnum_payerNotices;
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const CommPreferenceSetDtoPurposeEnum pickupCoordination =
      _$commPreferenceSetDtoPurposeEnum_pickupCoordination;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const CommPreferenceSetDtoPurposeEnum emergencyContact =
      _$commPreferenceSetDtoPurposeEnum_emergencyContact;

  static Serializer<CommPreferenceSetDtoPurposeEnum> get serializer =>
      _$commPreferenceSetDtoPurposeEnumSerializer;

  const CommPreferenceSetDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CommPreferenceSetDtoPurposeEnum> get values =>
      _$commPreferenceSetDtoPurposeEnumValues;
  static CommPreferenceSetDtoPurposeEnum valueOf(String name) =>
      _$commPreferenceSetDtoPurposeEnumValueOf(name);
}

class CommPreferenceSetDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sms')
  static const CommPreferenceSetDtoChannelEnum sms =
      _$commPreferenceSetDtoChannelEnum_sms;

  static Serializer<CommPreferenceSetDtoChannelEnum> get serializer =>
      _$commPreferenceSetDtoChannelEnumSerializer;

  const CommPreferenceSetDtoChannelEnum._(String name) : super(name);

  static BuiltSet<CommPreferenceSetDtoChannelEnum> get values =>
      _$commPreferenceSetDtoChannelEnumValues;
  static CommPreferenceSetDtoChannelEnum valueOf(String name) =>
      _$commPreferenceSetDtoChannelEnumValueOf(name);
}

class CommPreferenceSetDtoStateEnum extends EnumClass {
  /// opted_out withdraws consent; opted_in re-subscribes
  @BuiltValueEnumConst(wireName: r'opted_in')
  static const CommPreferenceSetDtoStateEnum optedIn =
      _$commPreferenceSetDtoStateEnum_optedIn;

  /// opted_out withdraws consent; opted_in re-subscribes
  @BuiltValueEnumConst(wireName: r'opted_out')
  static const CommPreferenceSetDtoStateEnum optedOut =
      _$commPreferenceSetDtoStateEnum_optedOut;

  static Serializer<CommPreferenceSetDtoStateEnum> get serializer =>
      _$commPreferenceSetDtoStateEnumSerializer;

  const CommPreferenceSetDtoStateEnum._(String name) : super(name);

  static BuiltSet<CommPreferenceSetDtoStateEnum> get values =>
      _$commPreferenceSetDtoStateEnumValues;
  static CommPreferenceSetDtoStateEnum valueOf(String name) =>
      _$commPreferenceSetDtoStateEnumValueOf(name);
}
