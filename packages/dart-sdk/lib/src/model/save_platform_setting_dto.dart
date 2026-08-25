//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_platform_setting_dto.g.dart';

/// SavePlatformSettingDto
///
/// Properties:
/// * [value] - Arbitrary JSON value to persist for this settings key (object or array).
@BuiltValue()
abstract class SavePlatformSettingDto
    implements Built<SavePlatformSettingDto, SavePlatformSettingDtoBuilder> {
  /// Arbitrary JSON value to persist for this settings key (object or array).
  @BuiltValueField(wireName: r'value')
  JsonObject get value;

  SavePlatformSettingDto._();

  factory SavePlatformSettingDto([
    void updates(SavePlatformSettingDtoBuilder b),
  ]) = _$SavePlatformSettingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SavePlatformSettingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SavePlatformSettingDto> get serializer =>
      _$SavePlatformSettingDtoSerializer();
}

class _$SavePlatformSettingDtoSerializer
    implements PrimitiveSerializer<SavePlatformSettingDto> {
  @override
  final Iterable<Type> types = const [
    SavePlatformSettingDto,
    _$SavePlatformSettingDto,
  ];

  @override
  final String wireName = r'SavePlatformSettingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SavePlatformSettingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SavePlatformSettingDto object, {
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
    required SavePlatformSettingDtoBuilder result,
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
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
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
  SavePlatformSettingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SavePlatformSettingDtoBuilder();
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
