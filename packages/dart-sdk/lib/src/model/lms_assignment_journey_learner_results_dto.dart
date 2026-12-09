//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_learner_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_learner_results_dto.g.dart';

/// LmsAssignmentJourneyLearnerResultsDto
///
/// Properties:
/// * [data]
@BuiltValue()
abstract class LmsAssignmentJourneyLearnerResultsDto
    implements
        Built<
          LmsAssignmentJourneyLearnerResultsDto,
          LmsAssignmentJourneyLearnerResultsDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentJourneyLearnerResultDto> get data;

  LmsAssignmentJourneyLearnerResultsDto._();

  factory LmsAssignmentJourneyLearnerResultsDto([
    void updates(LmsAssignmentJourneyLearnerResultsDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLearnerResultsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLearnerResultsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLearnerResultsDto> get serializer =>
      _$LmsAssignmentJourneyLearnerResultsDtoSerializer();
}

class _$LmsAssignmentJourneyLearnerResultsDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLearnerResultsDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLearnerResultsDto,
    _$LmsAssignmentJourneyLearnerResultsDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLearnerResultsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLearnerResultsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyLearnerResultDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLearnerResultsDto object, {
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
    required LmsAssignmentJourneyLearnerResultsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAssignmentJourneyLearnerResultDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentJourneyLearnerResultDto>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLearnerResultsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLearnerResultsDtoBuilder();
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
