//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_validate_name_dto.g.dart';

/// CountryProfileValidateNameDto
///
/// Properties:
/// * [value] - Full name exactly as written; never split or folded.
@BuiltValue()
abstract class CountryProfileValidateNameDto
    implements
        Built<
          CountryProfileValidateNameDto,
          CountryProfileValidateNameDtoBuilder
        > {
  /// Full name exactly as written; never split or folded.
  @BuiltValueField(wireName: r'value')
  String get value;

  CountryProfileValidateNameDto._();

  factory CountryProfileValidateNameDto([
    void updates(CountryProfileValidateNameDtoBuilder b),
  ]) = _$CountryProfileValidateNameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileValidateNameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileValidateNameDto> get serializer =>
      _$CountryProfileValidateNameDtoSerializer();
}

class _$CountryProfileValidateNameDtoSerializer
    implements PrimitiveSerializer<CountryProfileValidateNameDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileValidateNameDto,
    _$CountryProfileValidateNameDto,
  ];

  @override
  final String wireName = r'CountryProfileValidateNameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileValidateNameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileValidateNameDto object, {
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
    required CountryProfileValidateNameDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileValidateNameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileValidateNameDtoBuilder();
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
