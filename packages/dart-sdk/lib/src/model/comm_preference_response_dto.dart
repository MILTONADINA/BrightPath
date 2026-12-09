//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_preference_response_dto.g.dart';

/// CommPreferenceResponseDto
///
/// Properties:
/// * [id]
/// * [personRef]
/// * [purpose]
/// * [channel]
/// * [state]
/// * [effectiveAt]
/// * [version]
@BuiltValue()
abstract class CommPreferenceResponseDto
    implements
        Built<CommPreferenceResponseDto, CommPreferenceResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'person_ref')
  String get personRef;

  @BuiltValueField(wireName: r'purpose')
  CommPreferenceResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  @BuiltValueField(wireName: r'channel')
  CommPreferenceResponseDtoChannelEnum get channel;
  // enum channelEnum {  sms,  };

  @BuiltValueField(wireName: r'state')
  CommPreferenceResponseDtoStateEnum get state;
  // enum stateEnum {  opted_in,  opted_out,  };

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  CommPreferenceResponseDto._();

  factory CommPreferenceResponseDto([
    void updates(CommPreferenceResponseDtoBuilder b),
  ]) = _$CommPreferenceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommPreferenceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommPreferenceResponseDto> get serializer =>
      _$CommPreferenceResponseDtoSerializer();
}

class _$CommPreferenceResponseDtoSerializer
    implements PrimitiveSerializer<CommPreferenceResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommPreferenceResponseDto,
    _$CommPreferenceResponseDto,
  ];

  @override
  final String wireName = r'CommPreferenceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommPreferenceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(CommPreferenceResponseDtoPurposeEnum),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(CommPreferenceResponseDtoChannelEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CommPreferenceResponseDtoStateEnum),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommPreferenceResponseDto object, {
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
    required CommPreferenceResponseDtoBuilder result,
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
                      CommPreferenceResponseDtoPurposeEnum,
                    ),
                  )
                  as CommPreferenceResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommPreferenceResponseDtoChannelEnum,
                    ),
                  )
                  as CommPreferenceResponseDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommPreferenceResponseDtoStateEnum,
                    ),
                  )
                  as CommPreferenceResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommPreferenceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommPreferenceResponseDtoBuilder();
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

class CommPreferenceResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const CommPreferenceResponseDtoPurposeEnum guardianMessaging =
      _$commPreferenceResponseDtoPurposeEnum_guardianMessaging;
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const CommPreferenceResponseDtoPurposeEnum payerNotices =
      _$commPreferenceResponseDtoPurposeEnum_payerNotices;
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const CommPreferenceResponseDtoPurposeEnum pickupCoordination =
      _$commPreferenceResponseDtoPurposeEnum_pickupCoordination;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const CommPreferenceResponseDtoPurposeEnum emergencyContact =
      _$commPreferenceResponseDtoPurposeEnum_emergencyContact;

  static Serializer<CommPreferenceResponseDtoPurposeEnum> get serializer =>
      _$commPreferenceResponseDtoPurposeEnumSerializer;

  const CommPreferenceResponseDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CommPreferenceResponseDtoPurposeEnum> get values =>
      _$commPreferenceResponseDtoPurposeEnumValues;
  static CommPreferenceResponseDtoPurposeEnum valueOf(String name) =>
      _$commPreferenceResponseDtoPurposeEnumValueOf(name);
}

class CommPreferenceResponseDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sms')
  static const CommPreferenceResponseDtoChannelEnum sms =
      _$commPreferenceResponseDtoChannelEnum_sms;

  static Serializer<CommPreferenceResponseDtoChannelEnum> get serializer =>
      _$commPreferenceResponseDtoChannelEnumSerializer;

  const CommPreferenceResponseDtoChannelEnum._(String name) : super(name);

  static BuiltSet<CommPreferenceResponseDtoChannelEnum> get values =>
      _$commPreferenceResponseDtoChannelEnumValues;
  static CommPreferenceResponseDtoChannelEnum valueOf(String name) =>
      _$commPreferenceResponseDtoChannelEnumValueOf(name);
}

class CommPreferenceResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'opted_in')
  static const CommPreferenceResponseDtoStateEnum optedIn =
      _$commPreferenceResponseDtoStateEnum_optedIn;
  @BuiltValueEnumConst(wireName: r'opted_out')
  static const CommPreferenceResponseDtoStateEnum optedOut =
      _$commPreferenceResponseDtoStateEnum_optedOut;

  static Serializer<CommPreferenceResponseDtoStateEnum> get serializer =>
      _$commPreferenceResponseDtoStateEnumSerializer;

  const CommPreferenceResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<CommPreferenceResponseDtoStateEnum> get values =>
      _$commPreferenceResponseDtoStateEnumValues;
  static CommPreferenceResponseDtoStateEnum valueOf(String name) =>
      _$commPreferenceResponseDtoStateEnumValueOf(name);
}
