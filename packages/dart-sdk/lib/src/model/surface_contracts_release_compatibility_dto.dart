//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_compatibility_dto.g.dart';

/// SurfaceContractsReleaseCompatibilityDto
///
/// Properties:
/// * [min]
/// * [max]
@BuiltValue()
abstract class SurfaceContractsReleaseCompatibilityDto
    implements
        Built<
          SurfaceContractsReleaseCompatibilityDto,
          SurfaceContractsReleaseCompatibilityDtoBuilder
        > {
  @BuiltValueField(wireName: r'min')
  String get min;

  @BuiltValueField(wireName: r'max')
  String get max;

  SurfaceContractsReleaseCompatibilityDto._();

  factory SurfaceContractsReleaseCompatibilityDto([
    void updates(SurfaceContractsReleaseCompatibilityDtoBuilder b),
  ]) = _$SurfaceContractsReleaseCompatibilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseCompatibilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseCompatibilityDto> get serializer =>
      _$SurfaceContractsReleaseCompatibilityDtoSerializer();
}

class _$SurfaceContractsReleaseCompatibilityDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsReleaseCompatibilityDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseCompatibilityDto,
    _$SurfaceContractsReleaseCompatibilityDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseCompatibilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseCompatibilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'min';
    yield serializers.serialize(
      object.min,
      specifiedType: const FullType(String),
    );
    yield r'max';
    yield serializers.serialize(
      object.max,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseCompatibilityDto object, {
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
    required SurfaceContractsReleaseCompatibilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.min = valueDes;
          break;
        case r'max':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.max = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseCompatibilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseCompatibilityDtoBuilder();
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
