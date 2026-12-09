//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_rubric_score_dto.g.dart';

/// SaveRubricScoreDto
///
/// Properties:
/// * [criteriaId] - Rubric criterion id
/// * [levelId] - Selected performance level id
/// * [pointsAwarded] - Points awarded for this criterion
/// * [feedback] - Feedback for this criterion
@BuiltValue()
abstract class SaveRubricScoreDto
    implements Built<SaveRubricScoreDto, SaveRubricScoreDtoBuilder> {
  /// Rubric criterion id
  @BuiltValueField(wireName: r'criteria_id')
  String get criteriaId;

  /// Selected performance level id
  @BuiltValueField(wireName: r'level_id')
  String? get levelId;

  /// Points awarded for this criterion
  @BuiltValueField(wireName: r'points_awarded')
  num get pointsAwarded;

  /// Feedback for this criterion
  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  SaveRubricScoreDto._();

  factory SaveRubricScoreDto([void updates(SaveRubricScoreDtoBuilder b)]) =
      _$SaveRubricScoreDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveRubricScoreDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveRubricScoreDto> get serializer =>
      _$SaveRubricScoreDtoSerializer();
}

class _$SaveRubricScoreDtoSerializer
    implements PrimitiveSerializer<SaveRubricScoreDto> {
  @override
  final Iterable<Type> types = const [SaveRubricScoreDto, _$SaveRubricScoreDto];

  @override
  final String wireName = r'SaveRubricScoreDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveRubricScoreDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'criteria_id';
    yield serializers.serialize(
      object.criteriaId,
      specifiedType: const FullType(String),
    );
    if (object.levelId != null) {
      yield r'level_id';
      yield serializers.serialize(
        object.levelId,
        specifiedType: const FullType(String),
      );
    }
    yield r'points_awarded';
    yield serializers.serialize(
      object.pointsAwarded,
      specifiedType: const FullType(num),
    );
    if (object.feedback != null) {
      yield r'feedback';
      yield serializers.serialize(
        object.feedback,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveRubricScoreDto object, {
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
    required SaveRubricScoreDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'criteria_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.criteriaId = valueDes;
          break;
        case r'level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.levelId = valueDes;
          break;
        case r'points_awarded':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.pointsAwarded = valueDes;
          break;
        case r'feedback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feedback = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveRubricScoreDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveRubricScoreDtoBuilder();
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
