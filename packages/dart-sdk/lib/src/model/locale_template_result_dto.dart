//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_template_result_dto.g.dart';

/// LocaleTemplateResultDto
///
/// Properties:
/// * [id]
/// * [languageCode]
/// * [templateKey]
/// * [direction]
@BuiltValue()
abstract class LocaleTemplateResultDto
    implements Built<LocaleTemplateResultDto, LocaleTemplateResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'language_code')
  String get languageCode;

  @BuiltValueField(wireName: r'template_key')
  LocaleTemplateResultDtoTemplateKeyEnum get templateKey;
  // enum templateKeyEnum {  otp_verification,  password_recovery,  account_locked,  emergency_notice,  safeguarding_alert,  };

  @BuiltValueField(wireName: r'direction')
  LocaleTemplateResultDtoDirectionEnum get direction;
  // enum directionEnum {  ltr,  rtl,  };

  LocaleTemplateResultDto._();

  factory LocaleTemplateResultDto([
    void updates(LocaleTemplateResultDtoBuilder b),
  ]) = _$LocaleTemplateResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocaleTemplateResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocaleTemplateResultDto> get serializer =>
      _$LocaleTemplateResultDtoSerializer();
}

class _$LocaleTemplateResultDtoSerializer
    implements PrimitiveSerializer<LocaleTemplateResultDto> {
  @override
  final Iterable<Type> types = const [
    LocaleTemplateResultDto,
    _$LocaleTemplateResultDto,
  ];

  @override
  final String wireName = r'LocaleTemplateResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocaleTemplateResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(LocaleTemplateResultDtoTemplateKeyEnum),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(LocaleTemplateResultDtoDirectionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocaleTemplateResultDto object, {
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
    required LocaleTemplateResultDtoBuilder result,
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
                      LocaleTemplateResultDtoTemplateKeyEnum,
                    ),
                  )
                  as LocaleTemplateResultDtoTemplateKeyEnum;
          result.templateKey = valueDes;
          break;
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocaleTemplateResultDtoDirectionEnum,
                    ),
                  )
                  as LocaleTemplateResultDtoDirectionEnum;
          result.direction = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocaleTemplateResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocaleTemplateResultDtoBuilder();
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

class LocaleTemplateResultDtoTemplateKeyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'otp_verification')
  static const LocaleTemplateResultDtoTemplateKeyEnum otpVerification =
      _$localeTemplateResultDtoTemplateKeyEnum_otpVerification;
  @BuiltValueEnumConst(wireName: r'password_recovery')
  static const LocaleTemplateResultDtoTemplateKeyEnum passwordRecovery =
      _$localeTemplateResultDtoTemplateKeyEnum_passwordRecovery;
  @BuiltValueEnumConst(wireName: r'account_locked')
  static const LocaleTemplateResultDtoTemplateKeyEnum accountLocked =
      _$localeTemplateResultDtoTemplateKeyEnum_accountLocked;
  @BuiltValueEnumConst(wireName: r'emergency_notice')
  static const LocaleTemplateResultDtoTemplateKeyEnum emergencyNotice =
      _$localeTemplateResultDtoTemplateKeyEnum_emergencyNotice;
  @BuiltValueEnumConst(wireName: r'safeguarding_alert')
  static const LocaleTemplateResultDtoTemplateKeyEnum safeguardingAlert =
      _$localeTemplateResultDtoTemplateKeyEnum_safeguardingAlert;

  static Serializer<LocaleTemplateResultDtoTemplateKeyEnum> get serializer =>
      _$localeTemplateResultDtoTemplateKeyEnumSerializer;

  const LocaleTemplateResultDtoTemplateKeyEnum._(String name) : super(name);

  static BuiltSet<LocaleTemplateResultDtoTemplateKeyEnum> get values =>
      _$localeTemplateResultDtoTemplateKeyEnumValues;
  static LocaleTemplateResultDtoTemplateKeyEnum valueOf(String name) =>
      _$localeTemplateResultDtoTemplateKeyEnumValueOf(name);
}

class LocaleTemplateResultDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ltr')
  static const LocaleTemplateResultDtoDirectionEnum ltr =
      _$localeTemplateResultDtoDirectionEnum_ltr;
  @BuiltValueEnumConst(wireName: r'rtl')
  static const LocaleTemplateResultDtoDirectionEnum rtl =
      _$localeTemplateResultDtoDirectionEnum_rtl;

  static Serializer<LocaleTemplateResultDtoDirectionEnum> get serializer =>
      _$localeTemplateResultDtoDirectionEnumSerializer;

  const LocaleTemplateResultDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<LocaleTemplateResultDtoDirectionEnum> get values =>
      _$localeTemplateResultDtoDirectionEnumValues;
  static LocaleTemplateResultDtoDirectionEnum valueOf(String name) =>
      _$localeTemplateResultDtoDirectionEnumValueOf(name);
}
