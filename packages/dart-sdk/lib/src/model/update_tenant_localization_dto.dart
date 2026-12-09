//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_tenant_localization_dto.g.dart';

/// UpdateTenantLocalizationDto
///
/// Properties:
/// * [timezone] - IANA timezone, e.g. \"Africa/Nairobi\".
/// * [currency] - ISO 4217 currency code, e.g. \"KES\".
/// * [settings] - Free-form tenant settings (merged). MUST NOT carry phone, address or name rules or any regular expression: those come only from the selected country profile (feature 11 FR-004, BP-LOCALE-CONTACT-001).
@BuiltValue()
abstract class UpdateTenantLocalizationDto
    implements
        Built<UpdateTenantLocalizationDto, UpdateTenantLocalizationDtoBuilder> {
  /// IANA timezone, e.g. \"Africa/Nairobi\".
  @BuiltValueField(wireName: r'timezone')
  String? get timezone;

  /// ISO 4217 currency code, e.g. \"KES\".
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Free-form tenant settings (merged). MUST NOT carry phone, address or name rules or any regular expression: those come only from the selected country profile (feature 11 FR-004, BP-LOCALE-CONTACT-001).
  @BuiltValueField(wireName: r'settings')
  BuiltMap<String, JsonObject?>? get settings;

  UpdateTenantLocalizationDto._();

  factory UpdateTenantLocalizationDto([
    void updates(UpdateTenantLocalizationDtoBuilder b),
  ]) = _$UpdateTenantLocalizationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTenantLocalizationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTenantLocalizationDto> get serializer =>
      _$UpdateTenantLocalizationDtoSerializer();
}

class _$UpdateTenantLocalizationDtoSerializer
    implements PrimitiveSerializer<UpdateTenantLocalizationDto> {
  @override
  final Iterable<Type> types = const [
    UpdateTenantLocalizationDto,
    _$UpdateTenantLocalizationDto,
  ];

  @override
  final String wireName = r'UpdateTenantLocalizationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTenantLocalizationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.timezone != null) {
      yield r'timezone';
      yield serializers.serialize(
        object.timezone,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.settings != null) {
      yield r'settings';
      yield serializers.serialize(
        object.settings,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTenantLocalizationDto object, {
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
    required UpdateTenantLocalizationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'settings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.settings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateTenantLocalizationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTenantLocalizationDtoBuilder();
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
