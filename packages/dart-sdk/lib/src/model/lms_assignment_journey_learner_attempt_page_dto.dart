//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_learner_attempt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_learner_attempt_page_dto.g.dart';

/// LmsAssignmentJourneyLearnerAttemptPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class LmsAssignmentJourneyLearnerAttemptPageDto
    implements
        Built<
          LmsAssignmentJourneyLearnerAttemptPageDto,
          LmsAssignmentJourneyLearnerAttemptPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentJourneyLearnerAttemptDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  LmsAssignmentJourneyLearnerAttemptPageDto._();

  factory LmsAssignmentJourneyLearnerAttemptPageDto([
    void updates(LmsAssignmentJourneyLearnerAttemptPageDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLearnerAttemptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLearnerAttemptPageDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLearnerAttemptPageDto> get serializer =>
      _$LmsAssignmentJourneyLearnerAttemptPageDtoSerializer();
}

class _$LmsAssignmentJourneyLearnerAttemptPageDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLearnerAttemptPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLearnerAttemptPageDto,
    _$LmsAssignmentJourneyLearnerAttemptPageDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLearnerAttemptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLearnerAttemptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyLearnerAttemptDto),
      ]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLearnerAttemptPageDto object, {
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
    required LmsAssignmentJourneyLearnerAttemptPageDtoBuilder result,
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
                      FullType(LmsAssignmentJourneyLearnerAttemptDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentJourneyLearnerAttemptDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLearnerAttemptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLearnerAttemptPageDtoBuilder();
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
