//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/participant_student_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_row_dto.g.dart';

/// ParticipationRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [activityId]
/// * [studentId]
/// * [academicYearId]
/// * [role]
/// * [status]
/// * [joinedDate]
/// * [leftDate]
/// * [students]
@BuiltValue()
abstract class ParticipationRowDto
    implements Built<ParticipationRowDto, ParticipationRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'activity_id')
  String get activityId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'role')
  String? get role;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'joined_date')
  DateTime get joinedDate;

  @BuiltValueField(wireName: r'left_date')
  DateTime? get leftDate;

  @BuiltValueField(wireName: r'students')
  ParticipantStudentDto get students;

  ParticipationRowDto._();

  factory ParticipationRowDto([void updates(ParticipationRowDtoBuilder b)]) =
      _$ParticipationRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationRowDto> get serializer =>
      _$ParticipationRowDtoSerializer();
}

class _$ParticipationRowDtoSerializer
    implements PrimitiveSerializer<ParticipationRowDto> {
  @override
  final Iterable<Type> types = const [
    ParticipationRowDto,
    _$ParticipationRowDto,
  ];

  @override
  final String wireName = r'ParticipationRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'activity_id';
    yield serializers.serialize(
      object.activityId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield object.role == null
        ? null
        : serializers.serialize(
            object.role,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'joined_date';
    yield serializers.serialize(
      object.joinedDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'left_date';
    yield object.leftDate == null
        ? null
        : serializers.serialize(
            object.leftDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(ParticipantStudentDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationRowDto object, {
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
    required ParticipationRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'activity_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activityId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'role':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.role = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'joined_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.joinedDate = valueDes;
          break;
        case r'left_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.leftDate = valueDes;
          break;
        case r'students':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ParticipantStudentDto),
          ) as ParticipantStudentDto;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationRowDtoBuilder();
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
