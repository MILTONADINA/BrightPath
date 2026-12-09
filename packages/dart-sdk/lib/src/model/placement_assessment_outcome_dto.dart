//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_assessment_outcome_dto.g.dart';

/// PlacementAssessmentOutcomeDto
///
/// Properties:
/// * [componentKey]
/// * [outcome] - A label from the component's categorical scale, or a decimal inside its numeric range
@BuiltValue()
abstract class PlacementAssessmentOutcomeDto
    implements
        Built<
          PlacementAssessmentOutcomeDto,
          PlacementAssessmentOutcomeDtoBuilder
        > {
  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  /// A label from the component's categorical scale, or a decimal inside its numeric range
  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  PlacementAssessmentOutcomeDto._();

  factory PlacementAssessmentOutcomeDto([
    void updates(PlacementAssessmentOutcomeDtoBuilder b),
  ]) = _$PlacementAssessmentOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementAssessmentOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementAssessmentOutcomeDto> get serializer =>
      _$PlacementAssessmentOutcomeDtoSerializer();
}

class _$PlacementAssessmentOutcomeDtoSerializer
    implements PrimitiveSerializer<PlacementAssessmentOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    PlacementAssessmentOutcomeDto,
    _$PlacementAssessmentOutcomeDto,
  ];

  @override
  final String wireName = r'PlacementAssessmentOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementAssessmentOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementAssessmentOutcomeDto object, {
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
    required PlacementAssessmentOutcomeDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementAssessmentOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementAssessmentOutcomeDtoBuilder();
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
