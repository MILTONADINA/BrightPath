//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_integration_dto.g.dart';

/// UpdateIntegrationDto
///
/// Properties:
/// * [isActive] - Enable or disable the integration
@BuiltValue()
abstract class UpdateIntegrationDto
    implements Built<UpdateIntegrationDto, UpdateIntegrationDtoBuilder> {
  /// Enable or disable the integration
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateIntegrationDto._();

  factory UpdateIntegrationDto([void updates(UpdateIntegrationDtoBuilder b)]) =
      _$UpdateIntegrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateIntegrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateIntegrationDto> get serializer =>
      _$UpdateIntegrationDtoSerializer();
}

class _$UpdateIntegrationDtoSerializer
    implements PrimitiveSerializer<UpdateIntegrationDto> {
  @override
  final Iterable<Type> types = const [
    UpdateIntegrationDto,
    _$UpdateIntegrationDto,
  ];

  @override
  final String wireName = r'UpdateIntegrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateIntegrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateIntegrationDto object, {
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
    required UpdateIntegrationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateIntegrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateIntegrationDtoBuilder();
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
