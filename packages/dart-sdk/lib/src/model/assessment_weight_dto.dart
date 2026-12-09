//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_weight_dto.g.dart';

/// AssessmentWeightDto
///
/// Properties:
/// * [componentKey]
/// * [weight] - Exact percentage points, decimal string (never a number)
@BuiltValue()
abstract class AssessmentWeightDto
    implements Built<AssessmentWeightDto, AssessmentWeightDtoBuilder> {
  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  /// Exact percentage points, decimal string (never a number)
  @BuiltValueField(wireName: r'weight')
  String get weight;

  AssessmentWeightDto._();

  factory AssessmentWeightDto([void updates(AssessmentWeightDtoBuilder b)]) =
      _$AssessmentWeightDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentWeightDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentWeightDto> get serializer =>
      _$AssessmentWeightDtoSerializer();
}

class _$AssessmentWeightDtoSerializer
    implements PrimitiveSerializer<AssessmentWeightDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentWeightDto,
    _$AssessmentWeightDto,
  ];

  @override
  final String wireName = r'AssessmentWeightDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentWeightDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'weight';
    yield serializers.serialize(
      object.weight,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentWeightDto object, {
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
    required AssessmentWeightDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'component_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.weight = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentWeightDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentWeightDtoBuilder();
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
