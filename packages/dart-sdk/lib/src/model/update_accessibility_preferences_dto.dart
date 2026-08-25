//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_accessibility_preferences_dto.g.dart';

/// UpdateAccessibilityPreferencesDto
///
/// Properties:
/// * [highContrast] - Enable high contrast mode
/// * [reduceMotion] - Reduce motion and animations
/// * [largeText] - Use larger text sizes
/// * [screenReaderOptimized] - Optimize layout for screen readers
@BuiltValue()
abstract class UpdateAccessibilityPreferencesDto
    implements
        Built<
          UpdateAccessibilityPreferencesDto,
          UpdateAccessibilityPreferencesDtoBuilder
        > {
  /// Enable high contrast mode
  @BuiltValueField(wireName: r'high_contrast')
  bool? get highContrast;

  /// Reduce motion and animations
  @BuiltValueField(wireName: r'reduce_motion')
  bool? get reduceMotion;

  /// Use larger text sizes
  @BuiltValueField(wireName: r'large_text')
  bool? get largeText;

  /// Optimize layout for screen readers
  @BuiltValueField(wireName: r'screen_reader_optimized')
  bool? get screenReaderOptimized;

  UpdateAccessibilityPreferencesDto._();

  factory UpdateAccessibilityPreferencesDto([
    void updates(UpdateAccessibilityPreferencesDtoBuilder b),
  ]) = _$UpdateAccessibilityPreferencesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAccessibilityPreferencesDtoBuilder b) => b
    ..highContrast = false
    ..reduceMotion = false
    ..largeText = false
    ..screenReaderOptimized = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAccessibilityPreferencesDto> get serializer =>
      _$UpdateAccessibilityPreferencesDtoSerializer();
}

class _$UpdateAccessibilityPreferencesDtoSerializer
    implements PrimitiveSerializer<UpdateAccessibilityPreferencesDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAccessibilityPreferencesDto,
    _$UpdateAccessibilityPreferencesDto,
  ];

  @override
  final String wireName = r'UpdateAccessibilityPreferencesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAccessibilityPreferencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.highContrast != null) {
      yield r'high_contrast';
      yield serializers.serialize(
        object.highContrast,
        specifiedType: const FullType(bool),
      );
    }
    if (object.reduceMotion != null) {
      yield r'reduce_motion';
      yield serializers.serialize(
        object.reduceMotion,
        specifiedType: const FullType(bool),
      );
    }
    if (object.largeText != null) {
      yield r'large_text';
      yield serializers.serialize(
        object.largeText,
        specifiedType: const FullType(bool),
      );
    }
    if (object.screenReaderOptimized != null) {
      yield r'screen_reader_optimized';
      yield serializers.serialize(
        object.screenReaderOptimized,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAccessibilityPreferencesDto object, {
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
    required UpdateAccessibilityPreferencesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'high_contrast':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.highContrast = valueDes;
          break;
        case r'reduce_motion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reduceMotion = valueDes;
          break;
        case r'large_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.largeText = valueDes;
          break;
        case r'screen_reader_optimized':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.screenReaderOptimized = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAccessibilityPreferencesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAccessibilityPreferencesDtoBuilder();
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
