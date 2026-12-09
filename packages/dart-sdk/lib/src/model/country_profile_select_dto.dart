//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_select_dto.g.dart';

/// CountryProfileSelectDto
///
/// Properties:
/// * [countryCode] - ISO 3166-1 alpha-2 code.
/// * [version]
/// * [baseVersion] - Id of the selection the caller last read; required when one exists. A stale base answers 409.
/// * [intentId] - Client intent id; a retry with the same id returns the stored selection.
@BuiltValue()
abstract class CountryProfileSelectDto
    implements Built<CountryProfileSelectDto, CountryProfileSelectDtoBuilder> {
  /// ISO 3166-1 alpha-2 code.
  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'version')
  int get version;

  /// Id of the selection the caller last read; required when one exists. A stale base answers 409.
  @BuiltValueField(wireName: r'base_version')
  String? get baseVersion;

  /// Client intent id; a retry with the same id returns the stored selection.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CountryProfileSelectDto._();

  factory CountryProfileSelectDto([
    void updates(CountryProfileSelectDtoBuilder b),
  ]) = _$CountryProfileSelectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileSelectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileSelectDto> get serializer =>
      _$CountryProfileSelectDtoSerializer();
}

class _$CountryProfileSelectDtoSerializer
    implements PrimitiveSerializer<CountryProfileSelectDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileSelectDto,
    _$CountryProfileSelectDto,
  ];

  @override
  final String wireName = r'CountryProfileSelectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileSelectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileSelectDto object, {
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
    required CountryProfileSelectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileSelectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileSelectDtoBuilder();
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
