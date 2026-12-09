//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_locale_template_dto.g.dart';

/// CreateLocaleTemplateDto
///
/// Properties:
/// * [intentId] - Idempotency intent id (FR-026)
/// * [languageCode] - BCP-47 language tag
/// * [templateKey]
/// * [bodyText]
@BuiltValue()
abstract class CreateLocaleTemplateDto
    implements Built<CreateLocaleTemplateDto, CreateLocaleTemplateDtoBuilder> {
  /// Idempotency intent id (FR-026)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// BCP-47 language tag
  @BuiltValueField(wireName: r'language_code')
  String get languageCode;

  @BuiltValueField(wireName: r'template_key')
  CreateLocaleTemplateDtoTemplateKeyEnum get templateKey;
  // enum templateKeyEnum {  otp_verification,  password_recovery,  account_locked,  emergency_notice,  safeguarding_alert,  };

  @BuiltValueField(wireName: r'body_text')
  String get bodyText;

  CreateLocaleTemplateDto._();

  factory CreateLocaleTemplateDto([
    void updates(CreateLocaleTemplateDtoBuilder b),
  ]) = _$CreateLocaleTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateLocaleTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateLocaleTemplateDto> get serializer =>
      _$CreateLocaleTemplateDtoSerializer();
}

class _$CreateLocaleTemplateDtoSerializer
    implements PrimitiveSerializer<CreateLocaleTemplateDto> {
  @override
  final Iterable<Type> types = const [
    CreateLocaleTemplateDto,
    _$CreateLocaleTemplateDto,
  ];

  @override
  final String wireName = r'CreateLocaleTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateLocaleTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'language_code';
    yield serializers.serialize(
      object.languageCode,
      specifiedType: const FullType(String),
    );
    yield r'template_key';
    yield serializers.serialize(
      object.templateKey,
      specifiedType: const FullType(CreateLocaleTemplateDtoTemplateKeyEnum),
    );
    yield r'body_text';
    yield serializers.serialize(
      object.bodyText,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateLocaleTemplateDto object, {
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
    required CreateLocaleTemplateDtoBuilder result,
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
        case r'language_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.languageCode = valueDes;
          break;
        case r'template_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateLocaleTemplateDtoTemplateKeyEnum,
                    ),
                  )
                  as CreateLocaleTemplateDtoTemplateKeyEnum;
          result.templateKey = valueDes;
          break;
        case r'body_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bodyText = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateLocaleTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateLocaleTemplateDtoBuilder();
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

class CreateLocaleTemplateDtoTemplateKeyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'otp_verification')
  static const CreateLocaleTemplateDtoTemplateKeyEnum otpVerification =
      _$createLocaleTemplateDtoTemplateKeyEnum_otpVerification;
  @BuiltValueEnumConst(wireName: r'password_recovery')
  static const CreateLocaleTemplateDtoTemplateKeyEnum passwordRecovery =
      _$createLocaleTemplateDtoTemplateKeyEnum_passwordRecovery;
  @BuiltValueEnumConst(wireName: r'account_locked')
  static const CreateLocaleTemplateDtoTemplateKeyEnum accountLocked =
      _$createLocaleTemplateDtoTemplateKeyEnum_accountLocked;
  @BuiltValueEnumConst(wireName: r'emergency_notice')
  static const CreateLocaleTemplateDtoTemplateKeyEnum emergencyNotice =
      _$createLocaleTemplateDtoTemplateKeyEnum_emergencyNotice;
  @BuiltValueEnumConst(wireName: r'safeguarding_alert')
  static const CreateLocaleTemplateDtoTemplateKeyEnum safeguardingAlert =
      _$createLocaleTemplateDtoTemplateKeyEnum_safeguardingAlert;

  static Serializer<CreateLocaleTemplateDtoTemplateKeyEnum> get serializer =>
      _$createLocaleTemplateDtoTemplateKeyEnumSerializer;

  const CreateLocaleTemplateDtoTemplateKeyEnum._(String name) : super(name);

  static BuiltSet<CreateLocaleTemplateDtoTemplateKeyEnum> get values =>
      _$createLocaleTemplateDtoTemplateKeyEnumValues;
  static CreateLocaleTemplateDtoTemplateKeyEnum valueOf(String name) =>
      _$createLocaleTemplateDtoTemplateKeyEnumValueOf(name);
}
