//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_recipient_view_dto.g.dart';

/// ProviderDataExchangeRecipientViewDto
///
/// Properties:
/// * [id]
/// * [displayName]
/// * [channel]
/// * [purposes]
/// * [verificationState]
/// * [verifiedAt]
/// * [expiresAt]
/// * [createdAt]
@BuiltValue()
abstract class ProviderDataExchangeRecipientViewDto
    implements
        Built<
          ProviderDataExchangeRecipientViewDto,
          ProviderDataExchangeRecipientViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  @BuiltValueField(wireName: r'channel')
  ProviderDataExchangeRecipientViewDtoChannelEnum get channel;
  // enum channelEnum {  email,  sftp,  api,  manual_upload,  };

  @BuiltValueField(wireName: r'purposes')
  BuiltList<String> get purposes;

  @BuiltValueField(wireName: r'verification_state')
  ProviderDataExchangeRecipientViewDtoVerificationStateEnum
  get verificationState;
  // enum verificationStateEnum {  pending,  verified,  revoked,  };

  @BuiltValueField(wireName: r'verified_at')
  DateTime? get verifiedAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ProviderDataExchangeRecipientViewDto._();

  factory ProviderDataExchangeRecipientViewDto([
    void updates(ProviderDataExchangeRecipientViewDtoBuilder b),
  ]) = _$ProviderDataExchangeRecipientViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeRecipientViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeRecipientViewDto> get serializer =>
      _$ProviderDataExchangeRecipientViewDtoSerializer();
}

class _$ProviderDataExchangeRecipientViewDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeRecipientViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeRecipientViewDto,
    _$ProviderDataExchangeRecipientViewDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeRecipientViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeRecipientViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
        ProviderDataExchangeRecipientViewDtoChannelEnum,
      ),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'verification_state';
    yield serializers.serialize(
      object.verificationState,
      specifiedType: const FullType(
        ProviderDataExchangeRecipientViewDtoVerificationStateEnum,
      ),
    );
    yield r'verified_at';
    yield object.verifiedAt == null
        ? null
        : serializers.serialize(
            object.verifiedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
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
    ProviderDataExchangeRecipientViewDto object, {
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
    required ProviderDataExchangeRecipientViewDtoBuilder result,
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
                      ProviderDataExchangeRecipientViewDtoChannelEnum,
                    ),
                  )
                  as ProviderDataExchangeRecipientViewDtoChannelEnum;
          result.channel = valueDes;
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
        case r'verification_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeRecipientViewDtoVerificationStateEnum,
                    ),
                  )
                  as ProviderDataExchangeRecipientViewDtoVerificationStateEnum;
          result.verificationState = valueDes;
          break;
        case r'verified_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.verifiedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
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
  ProviderDataExchangeRecipientViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeRecipientViewDtoBuilder();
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

class ProviderDataExchangeRecipientViewDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const ProviderDataExchangeRecipientViewDtoChannelEnum email =
      _$providerDataExchangeRecipientViewDtoChannelEnum_email;
  @BuiltValueEnumConst(wireName: r'sftp')
  static const ProviderDataExchangeRecipientViewDtoChannelEnum sftp =
      _$providerDataExchangeRecipientViewDtoChannelEnum_sftp;
  @BuiltValueEnumConst(wireName: r'api')
  static const ProviderDataExchangeRecipientViewDtoChannelEnum api =
      _$providerDataExchangeRecipientViewDtoChannelEnum_api;
  @BuiltValueEnumConst(wireName: r'manual_upload')
  static const ProviderDataExchangeRecipientViewDtoChannelEnum manualUpload =
      _$providerDataExchangeRecipientViewDtoChannelEnum_manualUpload;

  static Serializer<ProviderDataExchangeRecipientViewDtoChannelEnum>
  get serializer => _$providerDataExchangeRecipientViewDtoChannelEnumSerializer;

  const ProviderDataExchangeRecipientViewDtoChannelEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeRecipientViewDtoChannelEnum> get values =>
      _$providerDataExchangeRecipientViewDtoChannelEnumValues;
  static ProviderDataExchangeRecipientViewDtoChannelEnum valueOf(String name) =>
      _$providerDataExchangeRecipientViewDtoChannelEnumValueOf(name);
}

class ProviderDataExchangeRecipientViewDtoVerificationStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const ProviderDataExchangeRecipientViewDtoVerificationStateEnum
  pending = _$providerDataExchangeRecipientViewDtoVerificationStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'verified')
  static const ProviderDataExchangeRecipientViewDtoVerificationStateEnum
  verified =
      _$providerDataExchangeRecipientViewDtoVerificationStateEnum_verified;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const ProviderDataExchangeRecipientViewDtoVerificationStateEnum
  revoked = _$providerDataExchangeRecipientViewDtoVerificationStateEnum_revoked;

  static Serializer<ProviderDataExchangeRecipientViewDtoVerificationStateEnum>
  get serializer =>
      _$providerDataExchangeRecipientViewDtoVerificationStateEnumSerializer;

  const ProviderDataExchangeRecipientViewDtoVerificationStateEnum._(String name)
    : super(name);

  static BuiltSet<ProviderDataExchangeRecipientViewDtoVerificationStateEnum>
  get values =>
      _$providerDataExchangeRecipientViewDtoVerificationStateEnumValues;
  static ProviderDataExchangeRecipientViewDtoVerificationStateEnum valueOf(
    String name,
  ) => _$providerDataExchangeRecipientViewDtoVerificationStateEnumValueOf(name);
}
