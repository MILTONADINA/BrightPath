//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_recruitment_assessment_dto.g.dart';

/// RecordRecruitmentAssessmentDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same scorecard.
/// * [criterionVersion] - The approved requisition revision whose criteria are scored.
/// * [scores] - One numeric score per essential criterion.
/// * [notes] - Minimised interview notes (no accommodation details).
@BuiltValue()
abstract class RecordRecruitmentAssessmentDto
    implements
        Built<
          RecordRecruitmentAssessmentDto,
          RecordRecruitmentAssessmentDtoBuilder
        > {
  /// Client intent id; a replay returns the same scorecard.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The approved requisition revision whose criteria are scored.
  @BuiltValueField(wireName: r'criterion_version')
  num get criterionVersion;

  /// One numeric score per essential criterion.
  @BuiltValueField(wireName: r'scores')
  BuiltMap<String, num> get scores;

  /// Minimised interview notes (no accommodation details).
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  RecordRecruitmentAssessmentDto._();

  factory RecordRecruitmentAssessmentDto([
    void updates(RecordRecruitmentAssessmentDtoBuilder b),
  ]) = _$RecordRecruitmentAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRecruitmentAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRecruitmentAssessmentDto> get serializer =>
      _$RecordRecruitmentAssessmentDtoSerializer();
}

class _$RecordRecruitmentAssessmentDtoSerializer
    implements PrimitiveSerializer<RecordRecruitmentAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    RecordRecruitmentAssessmentDto,
    _$RecordRecruitmentAssessmentDto,
  ];

  @override
  final String wireName = r'RecordRecruitmentAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRecruitmentAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'criterion_version';
    yield serializers.serialize(
      object.criterionVersion,
      specifiedType: const FullType(num),
    );
    yield r'scores';
    yield serializers.serialize(
      object.scores,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(num),
      ]),
    );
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
    RecordRecruitmentAssessmentDto object, {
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
    required RecordRecruitmentAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'criterion_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.criterionVersion = valueDes;
          break;
        case r'scores':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(num),
                    ]),
                  )
                  as BuiltMap<String, num>;
          result.scores.replace(valueDes);
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  RecordRecruitmentAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRecruitmentAssessmentDtoBuilder();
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
