//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/country_profile_reason_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_name_validation_dto.g.dart';

/// CountryProfileNameValidationDto
///
/// Properties:
/// * [valid]
/// * [preserved]
/// * [reasons]
@BuiltValue()
abstract class CountryProfileNameValidationDto
    implements
        Built<
          CountryProfileNameValidationDto,
          CountryProfileNameValidationDtoBuilder
        > {
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  @BuiltValueField(wireName: r'preserved')
  bool get preserved;

  @BuiltValueField(wireName: r'reasons')
  BuiltList<CountryProfileReasonDto> get reasons;

  CountryProfileNameValidationDto._();

  factory CountryProfileNameValidationDto([
    void updates(CountryProfileNameValidationDtoBuilder b),
  ]) = _$CountryProfileNameValidationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileNameValidationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileNameValidationDto> get serializer =>
      _$CountryProfileNameValidationDtoSerializer();
}

class _$CountryProfileNameValidationDtoSerializer
    implements PrimitiveSerializer<CountryProfileNameValidationDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileNameValidationDto,
    _$CountryProfileNameValidationDto,
  ];

  @override
  final String wireName = r'CountryProfileNameValidationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileNameValidationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    yield r'preserved';
    yield serializers.serialize(
      object.preserved,
      specifiedType: const FullType(bool),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [
        FullType(CountryProfileReasonDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileNameValidationDto object, {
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
    required CountryProfileNameValidationDtoBuilder result,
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
        case r'preserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.preserved = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileNameValidationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileNameValidationDtoBuilder();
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
