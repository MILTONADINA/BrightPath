//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_system_setting_dto.g.dart';

/// UpsertSystemSettingDto
///
/// Properties:
/// * [settingKey] - Setting key (unique within the category).
/// * [settingValue] - Arbitrary JSON value for the setting.
/// * [category] - Grouping category for the setting (defaults to \"general\").
@BuiltValue()
abstract class UpsertSystemSettingDto
    implements Built<UpsertSystemSettingDto, UpsertSystemSettingDtoBuilder> {
  /// Setting key (unique within the category).
  @BuiltValueField(wireName: r'setting_key')
  String get settingKey;

  /// Arbitrary JSON value for the setting.
  @BuiltValueField(wireName: r'setting_value')
  JsonObject get settingValue;

  /// Grouping category for the setting (defaults to \"general\").
  @BuiltValueField(wireName: r'category')
  String? get category;

  UpsertSystemSettingDto._();

  factory UpsertSystemSettingDto([
    void updates(UpsertSystemSettingDtoBuilder b),
  ]) = _$UpsertSystemSettingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertSystemSettingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertSystemSettingDto> get serializer =>
      _$UpsertSystemSettingDtoSerializer();
}

class _$UpsertSystemSettingDtoSerializer
    implements PrimitiveSerializer<UpsertSystemSettingDto> {
  @override
  final Iterable<Type> types = const [
    UpsertSystemSettingDto,
    _$UpsertSystemSettingDto,
  ];

  @override
  final String wireName = r'UpsertSystemSettingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertSystemSettingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'setting_key';
    yield serializers.serialize(
      object.settingKey,
      specifiedType: const FullType(String),
    );
    yield r'setting_value';
    yield serializers.serialize(
      object.settingValue,
      specifiedType: const FullType(JsonObject),
    );
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertSystemSettingDto object, {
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
    required UpsertSystemSettingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'setting_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settingKey = valueDes;
          break;
        case r'setting_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.settingValue = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertSystemSettingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertSystemSettingDtoBuilder();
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
