//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_university_application_dto.g.dart';

/// CreateUniversityApplicationDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [universityName] - Name of the university
/// * [course] - Course applied for
/// * [status] - Application status
/// * [applicationDate] - Application date in ISO 8601 format
@BuiltValue()
abstract class CreateUniversityApplicationDto implements Built<CreateUniversityApplicationDto, CreateUniversityApplicationDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Name of the university
  @BuiltValueField(wireName: r'university_name')
  String get universityName;

  /// Course applied for
  @BuiltValueField(wireName: r'course')
  String? get course;

  /// Application status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Application date in ISO 8601 format
  @BuiltValueField(wireName: r'application_date')
  String? get applicationDate;

  CreateUniversityApplicationDto._();

  factory CreateUniversityApplicationDto([void updates(CreateUniversityApplicationDtoBuilder b)]) = _$CreateUniversityApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateUniversityApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateUniversityApplicationDto> get serializer => _$CreateUniversityApplicationDtoSerializer();
}

class _$CreateUniversityApplicationDtoSerializer implements PrimitiveSerializer<CreateUniversityApplicationDto> {
  @override
  final Iterable<Type> types = const [CreateUniversityApplicationDto, _$CreateUniversityApplicationDto];

  @override
  final String wireName = r'CreateUniversityApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateUniversityApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'university_name';
    yield serializers.serialize(
      object.universityName,
      specifiedType: const FullType(String),
    );
    if (object.course != null) {
      yield r'course';
      yield serializers.serialize(
        object.course,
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
    if (object.applicationDate != null) {
      yield r'application_date';
      yield serializers.serialize(
        object.applicationDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateUniversityApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateUniversityApplicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'university_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.universityName = valueDes;
          break;
        case r'course':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.course = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'application_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.applicationDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateUniversityApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateUniversityApplicationDtoBuilder();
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

