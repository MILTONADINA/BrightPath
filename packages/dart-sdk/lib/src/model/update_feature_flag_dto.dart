//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_feature_flag_dto.g.dart';

/// UpdateFeatureFlagDto
///
/// Properties:
/// * [name] - Human-readable name
/// * [description] - Description of what this flag controls
/// * [defaultEnabled] - Global default enabled state
@BuiltValue()
abstract class UpdateFeatureFlagDto
    implements Built<UpdateFeatureFlagDto, UpdateFeatureFlagDtoBuilder> {
  /// Human-readable name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Description of what this flag controls
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Global default enabled state
  @BuiltValueField(wireName: r'default_enabled')
  bool? get defaultEnabled;

  UpdateFeatureFlagDto._();

  factory UpdateFeatureFlagDto([void updates(UpdateFeatureFlagDtoBuilder b)]) =
      _$UpdateFeatureFlagDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateFeatureFlagDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateFeatureFlagDto> get serializer =>
      _$UpdateFeatureFlagDtoSerializer();
}

class _$UpdateFeatureFlagDtoSerializer
    implements PrimitiveSerializer<UpdateFeatureFlagDto> {
  @override
  final Iterable<Type> types = const [
    UpdateFeatureFlagDto,
    _$UpdateFeatureFlagDto,
  ];

  @override
  final String wireName = r'UpdateFeatureFlagDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateFeatureFlagDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.defaultEnabled != null) {
      yield r'default_enabled';
      yield serializers.serialize(
        object.defaultEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateFeatureFlagDto object, {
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
    required UpdateFeatureFlagDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'default_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.defaultEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateFeatureFlagDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateFeatureFlagDtoBuilder();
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
