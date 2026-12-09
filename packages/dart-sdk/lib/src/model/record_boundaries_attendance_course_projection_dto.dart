//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundaries_attendance_projection_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_course_projection_dto.g.dart';

/// RecordBoundariesAttendanceCourseProjectionDto
///
/// Properties:
/// * [cohortId] - classes.id of the cohort
/// * [cohortName]
/// * [learnerId]
/// * [sourceVersion] - sha256 of the exact commits and corrections read; null when none
/// * [committedSessions]
/// * [uncommittedSessions] - Rostered sessions in the period not yet committed
/// * [projection]
@BuiltValue()
abstract class RecordBoundariesAttendanceCourseProjectionDto
    implements
        Built<
          RecordBoundariesAttendanceCourseProjectionDto,
          RecordBoundariesAttendanceCourseProjectionDtoBuilder
        > {
  /// classes.id of the cohort
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'cohort_name')
  String get cohortName;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// sha256 of the exact commits and corrections read; null when none
  @BuiltValueField(wireName: r'source_version')
  String? get sourceVersion;

  @BuiltValueField(wireName: r'committed_sessions')
  num get committedSessions;

  /// Rostered sessions in the period not yet committed
  @BuiltValueField(wireName: r'uncommitted_sessions')
  num get uncommittedSessions;

  @BuiltValueField(wireName: r'projection')
  RecordBoundariesAttendanceProjectionDto get projection;

  RecordBoundariesAttendanceCourseProjectionDto._();

  factory RecordBoundariesAttendanceCourseProjectionDto([
    void updates(RecordBoundariesAttendanceCourseProjectionDtoBuilder b),
  ]) = _$RecordBoundariesAttendanceCourseProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesAttendanceCourseProjectionDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesAttendanceCourseProjectionDto>
  get serializer => _$RecordBoundariesAttendanceCourseProjectionDtoSerializer();
}

class _$RecordBoundariesAttendanceCourseProjectionDtoSerializer
    implements
        PrimitiveSerializer<RecordBoundariesAttendanceCourseProjectionDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendanceCourseProjectionDto,
    _$RecordBoundariesAttendanceCourseProjectionDto,
  ];

  @override
  final String wireName = r'RecordBoundariesAttendanceCourseProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendanceCourseProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_name';
    yield serializers.serialize(
      object.cohortName,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield object.sourceVersion == null
        ? null
        : serializers.serialize(
            object.sourceVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'committed_sessions';
    yield serializers.serialize(
      object.committedSessions,
      specifiedType: const FullType(num),
    );
    yield r'uncommitted_sessions';
    yield serializers.serialize(
      object.uncommittedSessions,
      specifiedType: const FullType(num),
    );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(RecordBoundariesAttendanceProjectionDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesAttendanceCourseProjectionDto object, {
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
    required RecordBoundariesAttendanceCourseProjectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'cohort_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortName = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'source_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sourceVersion = valueDes;
          break;
        case r'committed_sessions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.committedSessions = valueDes;
          break;
        case r'uncommitted_sessions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.uncommittedSessions = valueDes;
          break;
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDto,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDto;
          result.projection.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesAttendanceCourseProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesAttendanceCourseProjectionDtoBuilder();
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
