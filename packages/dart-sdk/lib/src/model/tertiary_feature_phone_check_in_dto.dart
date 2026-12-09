//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_feature_phone_check_in_dto.g.dart';

/// TertiaryFeaturePhoneCheckInDto
///
/// Properties:
/// * [channel]
/// * [replayKey] - Provider message id; unique per provider (replay key)
/// * [msisdnToken] - Provider-tokenised sender; never a raw phone number
/// * [code]
/// * [sessionRef]
@BuiltValue()
abstract class TertiaryFeaturePhoneCheckInDto
    implements
        Built<
          TertiaryFeaturePhoneCheckInDto,
          TertiaryFeaturePhoneCheckInDtoBuilder
        > {
  @BuiltValueField(wireName: r'channel')
  TertiaryFeaturePhoneCheckInDtoChannelEnum get channel;
  // enum channelEnum {  SMS,  USSD,  };

  /// Provider message id; unique per provider (replay key)
  @BuiltValueField(wireName: r'replay_key')
  String get replayKey;

  /// Provider-tokenised sender; never a raw phone number
  @BuiltValueField(wireName: r'msisdn_token')
  String get msisdnToken;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'session_ref')
  String? get sessionRef;

  TertiaryFeaturePhoneCheckInDto._();

  factory TertiaryFeaturePhoneCheckInDto([
    void updates(TertiaryFeaturePhoneCheckInDtoBuilder b),
  ]) = _$TertiaryFeaturePhoneCheckInDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryFeaturePhoneCheckInDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryFeaturePhoneCheckInDto> get serializer =>
      _$TertiaryFeaturePhoneCheckInDtoSerializer();
}

class _$TertiaryFeaturePhoneCheckInDtoSerializer
    implements PrimitiveSerializer<TertiaryFeaturePhoneCheckInDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryFeaturePhoneCheckInDto,
    _$TertiaryFeaturePhoneCheckInDto,
  ];

  @override
  final String wireName = r'TertiaryFeaturePhoneCheckInDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryFeaturePhoneCheckInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(TertiaryFeaturePhoneCheckInDtoChannelEnum),
    );
    yield r'replay_key';
    yield serializers.serialize(
      object.replayKey,
      specifiedType: const FullType(String),
    );
    yield r'msisdn_token';
    yield serializers.serialize(
      object.msisdnToken,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    if (object.sessionRef != null) {
      yield r'session_ref';
      yield serializers.serialize(
        object.sessionRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryFeaturePhoneCheckInDto object, {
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
    required TertiaryFeaturePhoneCheckInDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryFeaturePhoneCheckInDtoChannelEnum,
                    ),
                  )
                  as TertiaryFeaturePhoneCheckInDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'replay_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replayKey = valueDes;
          break;
        case r'msisdn_token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.msisdnToken = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'session_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryFeaturePhoneCheckInDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryFeaturePhoneCheckInDtoBuilder();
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

class TertiaryFeaturePhoneCheckInDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SMS')
  static const TertiaryFeaturePhoneCheckInDtoChannelEnum SMS =
      _$tertiaryFeaturePhoneCheckInDtoChannelEnum_SMS;
  @BuiltValueEnumConst(wireName: r'USSD')
  static const TertiaryFeaturePhoneCheckInDtoChannelEnum USSD =
      _$tertiaryFeaturePhoneCheckInDtoChannelEnum_USSD;

  static Serializer<TertiaryFeaturePhoneCheckInDtoChannelEnum> get serializer =>
      _$tertiaryFeaturePhoneCheckInDtoChannelEnumSerializer;

  const TertiaryFeaturePhoneCheckInDtoChannelEnum._(String name) : super(name);

  static BuiltSet<TertiaryFeaturePhoneCheckInDtoChannelEnum> get values =>
      _$tertiaryFeaturePhoneCheckInDtoChannelEnumValues;
  static TertiaryFeaturePhoneCheckInDtoChannelEnum valueOf(String name) =>
      _$tertiaryFeaturePhoneCheckInDtoChannelEnumValueOf(name);
}
