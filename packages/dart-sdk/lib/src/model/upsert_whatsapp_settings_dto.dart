//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_whatsapp_settings_dto.g.dart';

/// UpsertWhatsappSettingsDto
///
/// Properties:
/// * [provider] - WhatsApp provider name
/// * [apiKey] - API key for WhatsApp
/// * [phoneNumberId] - Phone number ID from provider
/// * [businessAccountId] - WhatsApp Business Account ID
/// * [isActive] - Whether WhatsApp integration is active
@BuiltValue()
abstract class UpsertWhatsappSettingsDto
    implements
        Built<UpsertWhatsappSettingsDto, UpsertWhatsappSettingsDtoBuilder> {
  /// WhatsApp provider name
  @BuiltValueField(wireName: r'provider')
  String? get provider;

  /// API key for WhatsApp
  @BuiltValueField(wireName: r'api_key')
  String? get apiKey;

  /// Phone number ID from provider
  @BuiltValueField(wireName: r'phone_number_id')
  String? get phoneNumberId;

  /// WhatsApp Business Account ID
  @BuiltValueField(wireName: r'business_account_id')
  String? get businessAccountId;

  /// Whether WhatsApp integration is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpsertWhatsappSettingsDto._();

  factory UpsertWhatsappSettingsDto([
    void updates(UpsertWhatsappSettingsDtoBuilder b),
  ]) = _$UpsertWhatsappSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertWhatsappSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertWhatsappSettingsDto> get serializer =>
      _$UpsertWhatsappSettingsDtoSerializer();
}

class _$UpsertWhatsappSettingsDtoSerializer
    implements PrimitiveSerializer<UpsertWhatsappSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpsertWhatsappSettingsDto,
    _$UpsertWhatsappSettingsDto,
  ];

  @override
  final String wireName = r'UpsertWhatsappSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertWhatsappSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.provider != null) {
      yield r'provider';
      yield serializers.serialize(
        object.provider,
        specifiedType: const FullType(String),
      );
    }
    if (object.apiKey != null) {
      yield r'api_key';
      yield serializers.serialize(
        object.apiKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.phoneNumberId != null) {
      yield r'phone_number_id';
      yield serializers.serialize(
        object.phoneNumberId,
        specifiedType: const FullType(String),
      );
    }
    if (object.businessAccountId != null) {
      yield r'business_account_id';
      yield serializers.serialize(
        object.businessAccountId,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertWhatsappSettingsDto object, {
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
    required UpsertWhatsappSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'api_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.apiKey = valueDes;
          break;
        case r'phone_number_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phoneNumberId = valueDes;
          break;
        case r'business_account_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.businessAccountId = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertWhatsappSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertWhatsappSettingsDtoBuilder();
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
