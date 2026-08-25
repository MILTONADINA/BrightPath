//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_create_counseling_session_dto.g.dart';

/// StudentCreateCounselingSessionDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [counselorId] - Counselor staff ID
/// * [sessionDate] - Session date (ISO 8601)
/// * [sessionType] - Type of counseling session
/// * [reason] - Reason for the session
/// * [notes] - Additional notes
@BuiltValue()
abstract class StudentCreateCounselingSessionDto
    implements
        Built<
          StudentCreateCounselingSessionDto,
          StudentCreateCounselingSessionDtoBuilder
        > {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Counselor staff ID
  @BuiltValueField(wireName: r'counselor_id')
  String get counselorId;

  /// Session date (ISO 8601)
  @BuiltValueField(wireName: r'session_date')
  String get sessionDate;

  /// Type of counseling session
  @BuiltValueField(wireName: r'session_type')
  String? get sessionType;

  /// Reason for the session
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  StudentCreateCounselingSessionDto._();

  factory StudentCreateCounselingSessionDto([
    void updates(StudentCreateCounselingSessionDtoBuilder b),
  ]) = _$StudentCreateCounselingSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentCreateCounselingSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentCreateCounselingSessionDto> get serializer =>
      _$StudentCreateCounselingSessionDtoSerializer();
}

class _$StudentCreateCounselingSessionDtoSerializer
    implements PrimitiveSerializer<StudentCreateCounselingSessionDto> {
  @override
  final Iterable<Type> types = const [
    StudentCreateCounselingSessionDto,
    _$StudentCreateCounselingSessionDto,
  ];

  @override
  final String wireName = r'StudentCreateCounselingSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentCreateCounselingSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'counselor_id';
    yield serializers.serialize(
      object.counselorId,
      specifiedType: const FullType(String),
    );
    yield r'session_date';
    yield serializers.serialize(
      object.sessionDate,
      specifiedType: const FullType(String),
    );
    if (object.sessionType != null) {
      yield r'session_type';
      yield serializers.serialize(
        object.sessionType,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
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
    StudentCreateCounselingSessionDto object, {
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
    required StudentCreateCounselingSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'counselor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.counselorId = valueDes;
          break;
        case r'session_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionDate = valueDes;
          break;
        case r'session_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionType = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
  StudentCreateCounselingSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentCreateCounselingSessionDtoBuilder();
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
