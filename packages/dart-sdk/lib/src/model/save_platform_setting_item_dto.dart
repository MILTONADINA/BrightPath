//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_platform_setting_item_dto.g.dart';

/// SavePlatformSettingItemDto
///
/// Properties:
/// * [item]
@BuiltValue()
abstract class SavePlatformSettingItemDto
    implements
        Built<SavePlatformSettingItemDto, SavePlatformSettingItemDtoBuilder> {
  @BuiltValueField(wireName: r'item')
  BuiltMap<String, JsonObject?> get item;

  SavePlatformSettingItemDto._();

  factory SavePlatformSettingItemDto([
    void updates(SavePlatformSettingItemDtoBuilder b),
  ]) = _$SavePlatformSettingItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SavePlatformSettingItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SavePlatformSettingItemDto> get serializer =>
      _$SavePlatformSettingItemDtoSerializer();
}

class _$SavePlatformSettingItemDtoSerializer
    implements PrimitiveSerializer<SavePlatformSettingItemDto> {
  @override
  final Iterable<Type> types = const [
    SavePlatformSettingItemDto,
    _$SavePlatformSettingItemDto,
  ];

  @override
  final String wireName = r'SavePlatformSettingItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SavePlatformSettingItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item';
    yield serializers.serialize(
      object.item,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SavePlatformSettingItemDto object, {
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
    required SavePlatformSettingItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'item':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.item.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SavePlatformSettingItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SavePlatformSettingItemDtoBuilder();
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
