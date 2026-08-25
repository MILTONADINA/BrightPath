//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'toggle_feature_flag_dto.g.dart';

/// ToggleFeatureFlagDto
///
/// Properties:
/// * [isEnabled] - Desired enabled state for this tenant
@BuiltValue()
abstract class ToggleFeatureFlagDto
    implements Built<ToggleFeatureFlagDto, ToggleFeatureFlagDtoBuilder> {
  /// Desired enabled state for this tenant
  @BuiltValueField(wireName: r'isEnabled')
  bool get isEnabled;

  ToggleFeatureFlagDto._();

  factory ToggleFeatureFlagDto([void updates(ToggleFeatureFlagDtoBuilder b)]) =
      _$ToggleFeatureFlagDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ToggleFeatureFlagDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ToggleFeatureFlagDto> get serializer =>
      _$ToggleFeatureFlagDtoSerializer();
}

class _$ToggleFeatureFlagDtoSerializer
    implements PrimitiveSerializer<ToggleFeatureFlagDto> {
  @override
  final Iterable<Type> types = const [
    ToggleFeatureFlagDto,
    _$ToggleFeatureFlagDto,
  ];

  @override
  final String wireName = r'ToggleFeatureFlagDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ToggleFeatureFlagDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'isEnabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ToggleFeatureFlagDto object, {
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
    required ToggleFeatureFlagDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'isEnabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ToggleFeatureFlagDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ToggleFeatureFlagDtoBuilder();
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
