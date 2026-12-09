//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_validate_contact_dto.g.dart';

/// CountryProfileValidateContactDto
///
/// Properties:
/// * [kind]
/// * [value]
/// * [countryHint] - Informational only. Rules always come from the caller school selected profile version.
@BuiltValue()
abstract class CountryProfileValidateContactDto
    implements
        Built<
          CountryProfileValidateContactDto,
          CountryProfileValidateContactDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  CountryProfileValidateContactDtoKindEnum get kind;
  // enum kindEnum {  PHONE,  ADDRESS,  };

  @BuiltValueField(wireName: r'value')
  String get value;

  /// Informational only. Rules always come from the caller school selected profile version.
  @BuiltValueField(wireName: r'country_hint')
  String? get countryHint;

  CountryProfileValidateContactDto._();

  factory CountryProfileValidateContactDto([
    void updates(CountryProfileValidateContactDtoBuilder b),
  ]) = _$CountryProfileValidateContactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileValidateContactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileValidateContactDto> get serializer =>
      _$CountryProfileValidateContactDtoSerializer();
}

class _$CountryProfileValidateContactDtoSerializer
    implements PrimitiveSerializer<CountryProfileValidateContactDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileValidateContactDto,
    _$CountryProfileValidateContactDto,
  ];

  @override
  final String wireName = r'CountryProfileValidateContactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileValidateContactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CountryProfileValidateContactDtoKindEnum),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    if (object.countryHint != null) {
      yield r'country_hint';
      yield serializers.serialize(
        object.countryHint,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileValidateContactDto object, {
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
    required CountryProfileValidateContactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CountryProfileValidateContactDtoKindEnum,
                    ),
                  )
                  as CountryProfileValidateContactDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        case r'country_hint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.countryHint = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileValidateContactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileValidateContactDtoBuilder();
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

class CountryProfileValidateContactDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PHONE')
  static const CountryProfileValidateContactDtoKindEnum PHONE =
      _$countryProfileValidateContactDtoKindEnum_PHONE;
  @BuiltValueEnumConst(wireName: r'ADDRESS')
  static const CountryProfileValidateContactDtoKindEnum ADDRESS =
      _$countryProfileValidateContactDtoKindEnum_ADDRESS;

  static Serializer<CountryProfileValidateContactDtoKindEnum> get serializer =>
      _$countryProfileValidateContactDtoKindEnumSerializer;

  const CountryProfileValidateContactDtoKindEnum._(String name) : super(name);

  static BuiltSet<CountryProfileValidateContactDtoKindEnum> get values =>
      _$countryProfileValidateContactDtoKindEnumValues;
  static CountryProfileValidateContactDtoKindEnum valueOf(String name) =>
      _$countryProfileValidateContactDtoKindEnumValueOf(name);
}
