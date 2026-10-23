//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'risk_factor_dto.g.dart';

/// RiskFactorDto
///
/// Properties:
/// * [factor]
/// * [weight]
/// * [description]
@BuiltValue()
abstract class RiskFactorDto
    implements Built<RiskFactorDto, RiskFactorDtoBuilder> {
  @BuiltValueField(wireName: r'factor')
  String get factor;

  @BuiltValueField(wireName: r'weight')
  num get weight;

  @BuiltValueField(wireName: r'description')
  String get description;

  RiskFactorDto._();

  factory RiskFactorDto([void updates(RiskFactorDtoBuilder b)]) =
      _$RiskFactorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RiskFactorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RiskFactorDto> get serializer =>
      _$RiskFactorDtoSerializer();
}

class _$RiskFactorDtoSerializer implements PrimitiveSerializer<RiskFactorDto> {
  @override
  final Iterable<Type> types = const [RiskFactorDto, _$RiskFactorDto];

  @override
  final String wireName = r'RiskFactorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RiskFactorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor';
    yield serializers.serialize(
      object.factor,
      specifiedType: const FullType(String),
    );
    yield r'weight';
    yield serializers.serialize(
      object.weight,
      specifiedType: const FullType(num),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RiskFactorDto object, {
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
    required RiskFactorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.factor = valueDes;
          break;
        case r'weight':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.weight = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RiskFactorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RiskFactorDtoBuilder();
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
