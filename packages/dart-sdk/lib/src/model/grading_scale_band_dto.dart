//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grading_scale_band_dto.g.dart';

/// GradingScaleBandDto
///
/// Properties:
/// * [label]
/// * [lower] - Exact decimal lower endpoint
/// * [upper] - Exact decimal upper endpoint
/// * [lowerInclusive] - true = lower endpoint belongs to the band
/// * [upperInclusive] - true = upper endpoint belongs to the band
/// * [points] - Exact decimal grade points
@BuiltValue()
abstract class GradingScaleBandDto
    implements Built<GradingScaleBandDto, GradingScaleBandDtoBuilder> {
  @BuiltValueField(wireName: r'label')
  String get label;

  /// Exact decimal lower endpoint
  @BuiltValueField(wireName: r'lower')
  String get lower;

  /// Exact decimal upper endpoint
  @BuiltValueField(wireName: r'upper')
  String get upper;

  /// true = lower endpoint belongs to the band
  @BuiltValueField(wireName: r'lower_inclusive')
  bool get lowerInclusive;

  /// true = upper endpoint belongs to the band
  @BuiltValueField(wireName: r'upper_inclusive')
  bool get upperInclusive;

  /// Exact decimal grade points
  @BuiltValueField(wireName: r'points')
  String get points;

  GradingScaleBandDto._();

  factory GradingScaleBandDto([void updates(GradingScaleBandDtoBuilder b)]) =
      _$GradingScaleBandDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradingScaleBandDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradingScaleBandDto> get serializer =>
      _$GradingScaleBandDtoSerializer();
}

class _$GradingScaleBandDtoSerializer
    implements PrimitiveSerializer<GradingScaleBandDto> {
  @override
  final Iterable<Type> types = const [
    GradingScaleBandDto,
    _$GradingScaleBandDto,
  ];

  @override
  final String wireName = r'GradingScaleBandDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradingScaleBandDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'lower';
    yield serializers.serialize(
      object.lower,
      specifiedType: const FullType(String),
    );
    yield r'upper';
    yield serializers.serialize(
      object.upper,
      specifiedType: const FullType(String),
    );
    yield r'lower_inclusive';
    yield serializers.serialize(
      object.lowerInclusive,
      specifiedType: const FullType(bool),
    );
    yield r'upper_inclusive';
    yield serializers.serialize(
      object.upperInclusive,
      specifiedType: const FullType(bool),
    );
    yield r'points';
    yield serializers.serialize(
      object.points,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradingScaleBandDto object, {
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
    required GradingScaleBandDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'lower':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lower = valueDes;
          break;
        case r'upper':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.upper = valueDes;
          break;
        case r'lower_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.lowerInclusive = valueDes;
          break;
        case r'upper_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.upperInclusive = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.points = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradingScaleBandDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradingScaleBandDtoBuilder();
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
