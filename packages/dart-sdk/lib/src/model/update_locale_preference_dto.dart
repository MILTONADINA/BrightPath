//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_locale_preference_dto.g.dart';

/// UpdateLocalePreferenceDto
///
/// Properties:
/// * [locale] - BCP-47 / app locale code
/// * [timezone] - IANA timezone
/// * [dateFormat] - Date format pattern
/// * [timeFormat] - Time format
@BuiltValue()
abstract class UpdateLocalePreferenceDto
    implements
        Built<UpdateLocalePreferenceDto, UpdateLocalePreferenceDtoBuilder> {
  /// BCP-47 / app locale code
  @BuiltValueField(wireName: r'locale')
  String? get locale;

  /// IANA timezone
  @BuiltValueField(wireName: r'timezone')
  String? get timezone;

  /// Date format pattern
  @BuiltValueField(wireName: r'date_format')
  String? get dateFormat;

  /// Time format
  @BuiltValueField(wireName: r'time_format')
  String? get timeFormat;

  UpdateLocalePreferenceDto._();

  factory UpdateLocalePreferenceDto([
    void updates(UpdateLocalePreferenceDtoBuilder b),
  ]) = _$UpdateLocalePreferenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateLocalePreferenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateLocalePreferenceDto> get serializer =>
      _$UpdateLocalePreferenceDtoSerializer();
}

class _$UpdateLocalePreferenceDtoSerializer
    implements PrimitiveSerializer<UpdateLocalePreferenceDto> {
  @override
  final Iterable<Type> types = const [
    UpdateLocalePreferenceDto,
    _$UpdateLocalePreferenceDto,
  ];

  @override
  final String wireName = r'UpdateLocalePreferenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateLocalePreferenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.locale != null) {
      yield r'locale';
      yield serializers.serialize(
        object.locale,
        specifiedType: const FullType(String),
      );
    }
    if (object.timezone != null) {
      yield r'timezone';
      yield serializers.serialize(
        object.timezone,
        specifiedType: const FullType(String),
      );
    }
    if (object.dateFormat != null) {
      yield r'date_format';
      yield serializers.serialize(
        object.dateFormat,
        specifiedType: const FullType(String),
      );
    }
    if (object.timeFormat != null) {
      yield r'time_format';
      yield serializers.serialize(
        object.timeFormat,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateLocalePreferenceDto object, {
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
    required UpdateLocalePreferenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'date_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dateFormat = valueDes;
          break;
        case r'time_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timeFormat = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateLocalePreferenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateLocalePreferenceDtoBuilder();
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
