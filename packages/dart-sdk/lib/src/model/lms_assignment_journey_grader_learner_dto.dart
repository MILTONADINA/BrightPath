//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_grader_learner_dto.g.dart';

/// LmsAssignmentJourneyGraderLearnerDto
///
/// Properties:
/// * [studentRef] - Opaque learner reference in this school
/// * [displayName] - Preferred or given plus family name
@BuiltValue()
abstract class LmsAssignmentJourneyGraderLearnerDto
    implements
        Built<
          LmsAssignmentJourneyGraderLearnerDto,
          LmsAssignmentJourneyGraderLearnerDtoBuilder
        > {
  /// Opaque learner reference in this school
  @BuiltValueField(wireName: r'studentRef')
  String get studentRef;

  /// Preferred or given plus family name
  @BuiltValueField(wireName: r'displayName')
  String? get displayName;

  LmsAssignmentJourneyGraderLearnerDto._();

  factory LmsAssignmentJourneyGraderLearnerDto([
    void updates(LmsAssignmentJourneyGraderLearnerDtoBuilder b),
  ]) = _$LmsAssignmentJourneyGraderLearnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyGraderLearnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyGraderLearnerDto> get serializer =>
      _$LmsAssignmentJourneyGraderLearnerDtoSerializer();
}

class _$LmsAssignmentJourneyGraderLearnerDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyGraderLearnerDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyGraderLearnerDto,
    _$LmsAssignmentJourneyGraderLearnerDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyGraderLearnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyGraderLearnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentRef';
    yield serializers.serialize(
      object.studentRef,
      specifiedType: const FullType(String),
    );
    yield r'displayName';
    yield object.displayName == null
        ? null
        : serializers.serialize(
            object.displayName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyGraderLearnerDto object, {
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
    required LmsAssignmentJourneyGraderLearnerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentRef = valueDes;
          break;
        case r'displayName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyGraderLearnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyGraderLearnerDtoBuilder();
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
