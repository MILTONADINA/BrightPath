//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_notice_delivery_dto.g.dart';

/// TertiaryNoticeDeliveryDto
///
/// Properties:
/// * [id]
/// * [channel]
/// * [audience]
/// * [state]
/// * [denialCode] - Denial reason code; never a message body
/// * [attemptedAt]
@BuiltValue()
abstract class TertiaryNoticeDeliveryDto
    implements
        Built<TertiaryNoticeDeliveryDto, TertiaryNoticeDeliveryDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'channel')
  TertiaryNoticeDeliveryDtoChannelEnum get channel;
  // enum channelEnum {  IN_APP,  EMAIL,  SMS,  };

  @BuiltValueField(wireName: r'audience')
  TertiaryNoticeDeliveryDtoAudienceEnum get audience;
  // enum audienceEnum {  LEARNER,  GUARDIAN,  };

  @BuiltValueField(wireName: r'state')
  TertiaryNoticeDeliveryDtoStateEnum get state;
  // enum stateEnum {  PENDING,  DELIVERED,  DENIED,  WITHDRAWN,  };

  /// Denial reason code; never a message body
  @BuiltValueField(wireName: r'denial_code')
  String? get denialCode;

  @BuiltValueField(wireName: r'attempted_at')
  DateTime? get attemptedAt;

  TertiaryNoticeDeliveryDto._();

  factory TertiaryNoticeDeliveryDto([
    void updates(TertiaryNoticeDeliveryDtoBuilder b),
  ]) = _$TertiaryNoticeDeliveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryNoticeDeliveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryNoticeDeliveryDto> get serializer =>
      _$TertiaryNoticeDeliveryDtoSerializer();
}

class _$TertiaryNoticeDeliveryDtoSerializer
    implements PrimitiveSerializer<TertiaryNoticeDeliveryDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryNoticeDeliveryDto,
    _$TertiaryNoticeDeliveryDto,
  ];

  @override
  final String wireName = r'TertiaryNoticeDeliveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryNoticeDeliveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(TertiaryNoticeDeliveryDtoChannelEnum),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(TertiaryNoticeDeliveryDtoAudienceEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryNoticeDeliveryDtoStateEnum),
    );
    yield r'denial_code';
    yield object.denialCode == null
        ? null
        : serializers.serialize(
            object.denialCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'attempted_at';
    yield object.attemptedAt == null
        ? null
        : serializers.serialize(
            object.attemptedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryNoticeDeliveryDto object, {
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
    required TertiaryNoticeDeliveryDtoBuilder result,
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
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryNoticeDeliveryDtoChannelEnum,
                    ),
                  )
                  as TertiaryNoticeDeliveryDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryNoticeDeliveryDtoAudienceEnum,
                    ),
                  )
                  as TertiaryNoticeDeliveryDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryNoticeDeliveryDtoStateEnum,
                    ),
                  )
                  as TertiaryNoticeDeliveryDtoStateEnum;
          result.state = valueDes;
          break;
        case r'denial_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.denialCode = valueDes;
          break;
        case r'attempted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.attemptedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryNoticeDeliveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryNoticeDeliveryDtoBuilder();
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

class TertiaryNoticeDeliveryDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN_APP')
  static const TertiaryNoticeDeliveryDtoChannelEnum IN_APP =
      _$tertiaryNoticeDeliveryDtoChannelEnum_IN_APP;
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const TertiaryNoticeDeliveryDtoChannelEnum EMAIL =
      _$tertiaryNoticeDeliveryDtoChannelEnum_EMAIL;
  @BuiltValueEnumConst(wireName: r'SMS')
  static const TertiaryNoticeDeliveryDtoChannelEnum SMS =
      _$tertiaryNoticeDeliveryDtoChannelEnum_SMS;

  static Serializer<TertiaryNoticeDeliveryDtoChannelEnum> get serializer =>
      _$tertiaryNoticeDeliveryDtoChannelEnumSerializer;

  const TertiaryNoticeDeliveryDtoChannelEnum._(String name) : super(name);

  static BuiltSet<TertiaryNoticeDeliveryDtoChannelEnum> get values =>
      _$tertiaryNoticeDeliveryDtoChannelEnumValues;
  static TertiaryNoticeDeliveryDtoChannelEnum valueOf(String name) =>
      _$tertiaryNoticeDeliveryDtoChannelEnumValueOf(name);
}

class TertiaryNoticeDeliveryDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LEARNER')
  static const TertiaryNoticeDeliveryDtoAudienceEnum LEARNER =
      _$tertiaryNoticeDeliveryDtoAudienceEnum_LEARNER;
  @BuiltValueEnumConst(wireName: r'GUARDIAN')
  static const TertiaryNoticeDeliveryDtoAudienceEnum GUARDIAN =
      _$tertiaryNoticeDeliveryDtoAudienceEnum_GUARDIAN;

  static Serializer<TertiaryNoticeDeliveryDtoAudienceEnum> get serializer =>
      _$tertiaryNoticeDeliveryDtoAudienceEnumSerializer;

  const TertiaryNoticeDeliveryDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<TertiaryNoticeDeliveryDtoAudienceEnum> get values =>
      _$tertiaryNoticeDeliveryDtoAudienceEnumValues;
  static TertiaryNoticeDeliveryDtoAudienceEnum valueOf(String name) =>
      _$tertiaryNoticeDeliveryDtoAudienceEnumValueOf(name);
}

class TertiaryNoticeDeliveryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const TertiaryNoticeDeliveryDtoStateEnum PENDING =
      _$tertiaryNoticeDeliveryDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'DELIVERED')
  static const TertiaryNoticeDeliveryDtoStateEnum DELIVERED =
      _$tertiaryNoticeDeliveryDtoStateEnum_DELIVERED;
  @BuiltValueEnumConst(wireName: r'DENIED')
  static const TertiaryNoticeDeliveryDtoStateEnum DENIED =
      _$tertiaryNoticeDeliveryDtoStateEnum_DENIED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const TertiaryNoticeDeliveryDtoStateEnum WITHDRAWN =
      _$tertiaryNoticeDeliveryDtoStateEnum_WITHDRAWN;

  static Serializer<TertiaryNoticeDeliveryDtoStateEnum> get serializer =>
      _$tertiaryNoticeDeliveryDtoStateEnumSerializer;

  const TertiaryNoticeDeliveryDtoStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryNoticeDeliveryDtoStateEnum> get values =>
      _$tertiaryNoticeDeliveryDtoStateEnumValues;
  static TertiaryNoticeDeliveryDtoStateEnum valueOf(String name) =>
      _$tertiaryNoticeDeliveryDtoStateEnumValueOf(name);
}
