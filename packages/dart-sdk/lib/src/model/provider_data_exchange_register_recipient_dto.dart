//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_register_recipient_dto.g.dart';

/// ProviderDataExchangeRegisterRecipientDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same recipient
/// * [displayName]
/// * [channel]
/// * [address] - Destination address; stored only as a hash, never echoed back
/// * [purposes] - Each purpose is its own disclosure operation
@BuiltValue()
abstract class ProviderDataExchangeRegisterRecipientDto
    implements
        Built<
          ProviderDataExchangeRegisterRecipientDto,
          ProviderDataExchangeRegisterRecipientDtoBuilder
        > {
  /// Client intent; a replay returns the same recipient
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  @BuiltValueField(wireName: r'channel')
  ProviderDataExchangeRegisterRecipientDtoChannelEnum get channel;
  // enum channelEnum {  email,  sftp,  api,  manual_upload,  };

  /// Destination address; stored only as a hash, never echoed back
  @BuiltValueField(wireName: r'address')
  String get address;

  /// Each purpose is its own disclosure operation
  @BuiltValueField(wireName: r'purposes')
  BuiltList<String> get purposes;

  ProviderDataExchangeRegisterRecipientDto._();

  factory ProviderDataExchangeRegisterRecipientDto([
    void updates(ProviderDataExchangeRegisterRecipientDtoBuilder b),
  ]) = _$ProviderDataExchangeRegisterRecipientDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeRegisterRecipientDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeRegisterRecipientDto> get serializer =>
      _$ProviderDataExchangeRegisterRecipientDtoSerializer();
}

class _$ProviderDataExchangeRegisterRecipientDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeRegisterRecipientDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeRegisterRecipientDto,
    _$ProviderDataExchangeRegisterRecipientDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeRegisterRecipientDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeRegisterRecipientDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(
        ProviderDataExchangeRegisterRecipientDtoChannelEnum,
      ),
    );
    yield r'address';
    yield serializers.serialize(
      object.address,
      specifiedType: const FullType(String),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeRegisterRecipientDto object, {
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
    required ProviderDataExchangeRegisterRecipientDtoBuilder result,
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
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeRegisterRecipientDtoChannelEnum,
                    ),
                  )
                  as ProviderDataExchangeRegisterRecipientDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.address = valueDes;
          break;
        case r'purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.purposes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeRegisterRecipientDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeRegisterRecipientDtoBuilder();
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

class ProviderDataExchangeRegisterRecipientDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const ProviderDataExchangeRegisterRecipientDtoChannelEnum email =
      _$providerDataExchangeRegisterRecipientDtoChannelEnum_email;
  @BuiltValueEnumConst(wireName: r'sftp')
  static const ProviderDataExchangeRegisterRecipientDtoChannelEnum sftp =
      _$providerDataExchangeRegisterRecipientDtoChannelEnum_sftp;
  @BuiltValueEnumConst(wireName: r'api')
  static const ProviderDataExchangeRegisterRecipientDtoChannelEnum api =
      _$providerDataExchangeRegisterRecipientDtoChannelEnum_api;
  @BuiltValueEnumConst(wireName: r'manual_upload')
  static const ProviderDataExchangeRegisterRecipientDtoChannelEnum
  manualUpload =
      _$providerDataExchangeRegisterRecipientDtoChannelEnum_manualUpload;

  static Serializer<ProviderDataExchangeRegisterRecipientDtoChannelEnum>
  get serializer =>
      _$providerDataExchangeRegisterRecipientDtoChannelEnumSerializer;

  const ProviderDataExchangeRegisterRecipientDtoChannelEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeRegisterRecipientDtoChannelEnum>
  get values => _$providerDataExchangeRegisterRecipientDtoChannelEnumValues;
  static ProviderDataExchangeRegisterRecipientDtoChannelEnum valueOf(
    String name,
  ) => _$providerDataExchangeRegisterRecipientDtoChannelEnumValueOf(name);
}
