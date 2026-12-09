//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/country_profile_reason_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_contact_validation_dto.g.dart';

/// CountryProfileContactValidationDto
///
/// Properties:
/// * [valid]
/// * [canonical] - Canonical identity (E.164 or entered text).
/// * [display] - Display rendering; never identity.
/// * [reasons]
/// * [profileCountryCode]
/// * [profileVersion]
@BuiltValue()
abstract class CountryProfileContactValidationDto
    implements
        Built<
          CountryProfileContactValidationDto,
          CountryProfileContactValidationDtoBuilder
        > {
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  /// Canonical identity (E.164 or entered text).
  @BuiltValueField(wireName: r'canonical')
  String? get canonical;

  /// Display rendering; never identity.
  @BuiltValueField(wireName: r'display')
  String? get display;

  @BuiltValueField(wireName: r'reasons')
  BuiltList<CountryProfileReasonDto> get reasons;

  @BuiltValueField(wireName: r'profile_country_code')
  String get profileCountryCode;

  @BuiltValueField(wireName: r'profile_version')
  int get profileVersion;

  CountryProfileContactValidationDto._();

  factory CountryProfileContactValidationDto([
    void updates(CountryProfileContactValidationDtoBuilder b),
  ]) = _$CountryProfileContactValidationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileContactValidationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileContactValidationDto> get serializer =>
      _$CountryProfileContactValidationDtoSerializer();
}

class _$CountryProfileContactValidationDtoSerializer
    implements PrimitiveSerializer<CountryProfileContactValidationDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileContactValidationDto,
    _$CountryProfileContactValidationDto,
  ];

  @override
  final String wireName = r'CountryProfileContactValidationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileContactValidationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    yield r'canonical';
    yield object.canonical == null
        ? null
        : serializers.serialize(
            object.canonical,
            specifiedType: const FullType.nullable(String),
          );
    yield r'display';
    yield object.display == null
        ? null
        : serializers.serialize(
            object.display,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [
        FullType(CountryProfileReasonDto),
      ]),
    );
    yield r'profile_country_code';
    yield serializers.serialize(
      object.profileCountryCode,
      specifiedType: const FullType(String),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileContactValidationDto object, {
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
    required CountryProfileContactValidationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
          break;
        case r'canonical':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.canonical = valueDes;
          break;
        case r'display':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.display = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CountryProfileReasonDto),
                    ]),
                  )
                  as BuiltList<CountryProfileReasonDto>;
          result.reasons.replace(valueDes);
          break;
        case r'profile_country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileCountryCode = valueDes;
          break;
        case r'profile_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.profileVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileContactValidationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileContactValidationDtoBuilder();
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
