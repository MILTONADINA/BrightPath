//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_grader_attempt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_grader_attempt_page_dto.g.dart';

/// LmsAssignmentJourneyGraderAttemptPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class LmsAssignmentJourneyGraderAttemptPageDto
    implements
        Built<
          LmsAssignmentJourneyGraderAttemptPageDto,
          LmsAssignmentJourneyGraderAttemptPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentJourneyGraderAttemptDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  LmsAssignmentJourneyGraderAttemptPageDto._();

  factory LmsAssignmentJourneyGraderAttemptPageDto([
    void updates(LmsAssignmentJourneyGraderAttemptPageDtoBuilder b),
  ]) = _$LmsAssignmentJourneyGraderAttemptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyGraderAttemptPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyGraderAttemptPageDto> get serializer =>
      _$LmsAssignmentJourneyGraderAttemptPageDtoSerializer();
}

class _$LmsAssignmentJourneyGraderAttemptPageDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyGraderAttemptPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyGraderAttemptPageDto,
    _$LmsAssignmentJourneyGraderAttemptPageDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyGraderAttemptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyGraderAttemptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyGraderAttemptDto),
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
    LmsAssignmentJourneyGraderAttemptPageDto object, {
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
    required LmsAssignmentJourneyGraderAttemptPageDtoBuilder result,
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
                      FullType(LmsAssignmentJourneyGraderAttemptDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentJourneyGraderAttemptDto>;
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
  LmsAssignmentJourneyGraderAttemptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyGraderAttemptPageDtoBuilder();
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
