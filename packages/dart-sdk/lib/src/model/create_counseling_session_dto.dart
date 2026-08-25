//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_counseling_session_dto.g.dart';

/// CreateCounselingSessionDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [reason] - Reason for counseling session
/// * [sessionDate] - Session date
/// * [sessionType] - Session type
/// * [notes] - Session notes
/// * [recommendations] - Recommendations
/// * [status] - Status
@BuiltValue()
abstract class CreateCounselingSessionDto
    implements
        Built<CreateCounselingSessionDto, CreateCounselingSessionDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Reason for counseling session
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Session date
  @BuiltValueField(wireName: r'session_date')
  String get sessionDate;

  /// Session type
  @BuiltValueField(wireName: r'session_type')
  String? get sessionType;

  /// Session notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Recommendations
  @BuiltValueField(wireName: r'recommendations')
  String? get recommendations;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  CreateCounselingSessionDto._();

  factory CreateCounselingSessionDto([
    void updates(CreateCounselingSessionDtoBuilder b),
  ]) = _$CreateCounselingSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCounselingSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCounselingSessionDto> get serializer =>
      _$CreateCounselingSessionDtoSerializer();
}

class _$CreateCounselingSessionDtoSerializer
    implements PrimitiveSerializer<CreateCounselingSessionDto> {
  @override
  final Iterable<Type> types = const [
    CreateCounselingSessionDto,
    _$CreateCounselingSessionDto,
  ];

  @override
  final String wireName = r'CreateCounselingSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCounselingSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.recommendations != null) {
      yield r'recommendations';
      yield serializers.serialize(
        object.recommendations,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCounselingSessionDto object, {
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
    required CreateCounselingSessionDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'recommendations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recommendations = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCounselingSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCounselingSessionDtoBuilder();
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
