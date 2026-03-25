//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_competency_assessment_dto.g.dart';

/// UpdateCompetencyAssessmentDto
///
/// Properties:
/// * [result] - Result
/// * [score] - Score
/// * [notes] - Notes
@BuiltValue()
abstract class UpdateCompetencyAssessmentDto implements Built<UpdateCompetencyAssessmentDto, UpdateCompetencyAssessmentDtoBuilder> {
  /// Result
  @BuiltValueField(wireName: r'result')
  String? get result;

  /// Score
  @BuiltValueField(wireName: r'score')
  num? get score;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateCompetencyAssessmentDto._();

  factory UpdateCompetencyAssessmentDto([void updates(UpdateCompetencyAssessmentDtoBuilder b)]) = _$UpdateCompetencyAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCompetencyAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCompetencyAssessmentDto> get serializer => _$UpdateCompetencyAssessmentDtoSerializer();
}

class _$UpdateCompetencyAssessmentDtoSerializer implements PrimitiveSerializer<UpdateCompetencyAssessmentDto> {
  @override
  final Iterable<Type> types = const [UpdateCompetencyAssessmentDto, _$UpdateCompetencyAssessmentDto];

  @override
  final String wireName = r'UpdateCompetencyAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCompetencyAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.result != null) {
      yield r'result';
      yield serializers.serialize(
        object.result,
        specifiedType: const FullType(String),
      );
    }
    if (object.score != null) {
      yield r'score';
      yield serializers.serialize(
        object.score,
        specifiedType: const FullType(num),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCompetencyAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateCompetencyAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.result = valueDes;
          break;
        case r'score':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.score = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCompetencyAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCompetencyAssessmentDtoBuilder();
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

