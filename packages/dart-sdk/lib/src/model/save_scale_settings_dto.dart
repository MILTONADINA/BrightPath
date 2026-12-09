//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grade_scale_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_scale_settings_dto.g.dart';

/// SaveScaleSettingsDto
///
/// Properties:
/// * [settings] - Grade scale bands (max 100)
@BuiltValue()
abstract class SaveScaleSettingsDto
    implements Built<SaveScaleSettingsDto, SaveScaleSettingsDtoBuilder> {
  /// Grade scale bands (max 100)
  @BuiltValueField(wireName: r'settings')
  BuiltList<GradeScaleItemDto> get settings;

  SaveScaleSettingsDto._();

  factory SaveScaleSettingsDto([void updates(SaveScaleSettingsDtoBuilder b)]) =
      _$SaveScaleSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveScaleSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveScaleSettingsDto> get serializer =>
      _$SaveScaleSettingsDtoSerializer();
}

class _$SaveScaleSettingsDtoSerializer
    implements PrimitiveSerializer<SaveScaleSettingsDto> {
  @override
  final Iterable<Type> types = const [
    SaveScaleSettingsDto,
    _$SaveScaleSettingsDto,
  ];

  @override
  final String wireName = r'SaveScaleSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveScaleSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'settings';
    yield serializers.serialize(
      object.settings,
      specifiedType: const FullType(BuiltList, [FullType(GradeScaleItemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveScaleSettingsDto object, {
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
    required SaveScaleSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'settings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(GradeScaleItemDto),
                    ]),
                  )
                  as BuiltList<GradeScaleItemDto>;
          result.settings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveScaleSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveScaleSettingsDtoBuilder();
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
