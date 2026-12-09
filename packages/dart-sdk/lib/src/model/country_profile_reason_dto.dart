//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_reason_dto.g.dart';

/// CountryProfileReasonDto
///
/// Properties:
/// * [code]
/// * [ruleId]
/// * [message] - Plain-language guidance; never echoes the value.
@BuiltValue()
abstract class CountryProfileReasonDto
    implements Built<CountryProfileReasonDto, CountryProfileReasonDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'rule_id')
  String get ruleId;

  /// Plain-language guidance; never echoes the value.
  @BuiltValueField(wireName: r'message')
  String get message;

  CountryProfileReasonDto._();

  factory CountryProfileReasonDto([
    void updates(CountryProfileReasonDtoBuilder b),
  ]) = _$CountryProfileReasonDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileReasonDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileReasonDto> get serializer =>
      _$CountryProfileReasonDtoSerializer();
}

class _$CountryProfileReasonDtoSerializer
    implements PrimitiveSerializer<CountryProfileReasonDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileReasonDto,
    _$CountryProfileReasonDto,
  ];

  @override
  final String wireName = r'CountryProfileReasonDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileReasonDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'rule_id';
    yield serializers.serialize(
      object.ruleId,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileReasonDto object, {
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
    required CountryProfileReasonDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleId = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileReasonDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileReasonDtoBuilder();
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
