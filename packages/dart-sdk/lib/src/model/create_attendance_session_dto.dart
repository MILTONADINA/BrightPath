//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_attendance_session_dto.g.dart';

/// CreateAttendanceSessionDto
///
/// Properties:
/// * [classSectionId] - Class section ID
/// * [courseId] - Course ID (accepted, not persisted)
/// * [date] - Session date (within last 2 years, not future)
/// * [sessionType] - Session type label (accepted, not persisted)
@BuiltValue()
abstract class CreateAttendanceSessionDto
    implements
        Built<CreateAttendanceSessionDto, CreateAttendanceSessionDtoBuilder> {
  /// Class section ID
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// Course ID (accepted, not persisted)
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  /// Session date (within last 2 years, not future)
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Session type label (accepted, not persisted)
  @BuiltValueField(wireName: r'session_type')
  String? get sessionType;

  CreateAttendanceSessionDto._();

  factory CreateAttendanceSessionDto([
    void updates(CreateAttendanceSessionDtoBuilder b),
  ]) = _$CreateAttendanceSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAttendanceSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAttendanceSessionDto> get serializer =>
      _$CreateAttendanceSessionDtoSerializer();
}

class _$CreateAttendanceSessionDtoSerializer
    implements PrimitiveSerializer<CreateAttendanceSessionDto> {
  @override
  final Iterable<Type> types = const [
    CreateAttendanceSessionDto,
    _$CreateAttendanceSessionDto,
  ];

  @override
  final String wireName = r'CreateAttendanceSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAttendanceSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    if (object.sessionType != null) {
      yield r'session_type';
      yield serializers.serialize(
        object.sessionType,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAttendanceSessionDto object, {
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
    required CreateAttendanceSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.courseId = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAttendanceSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAttendanceSessionDtoBuilder();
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
