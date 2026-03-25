//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_attendance_record_dto.g.dart';

/// CreateAttendanceRecordDto
///
/// Properties:
/// * [classId] - Class ID
/// * [date] - Date of attendance
/// * [termId] - Academic term ID
/// * [sessionType] - Session type
/// * [subjectId] - Subject ID (if lesson-level attendance)
/// * [notes] - Notes or comments
@BuiltValue()
abstract class CreateAttendanceRecordDto implements Built<CreateAttendanceRecordDto, CreateAttendanceRecordDtoBuilder> {
  /// Class ID
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Date of attendance
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Academic term ID
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Session type
  @BuiltValueField(wireName: r'session_type')
  CreateAttendanceRecordDtoSessionTypeEnum? get sessionType;
  // enum sessionTypeEnum {  morning,  afternoon,  full_day,  lesson,  };

  /// Subject ID (if lesson-level attendance)
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// Notes or comments
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateAttendanceRecordDto._();

  factory CreateAttendanceRecordDto([void updates(CreateAttendanceRecordDtoBuilder b)]) = _$CreateAttendanceRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAttendanceRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAttendanceRecordDto> get serializer => _$CreateAttendanceRecordDtoSerializer();
}

class _$CreateAttendanceRecordDtoSerializer implements PrimitiveSerializer<CreateAttendanceRecordDto> {
  @override
  final Iterable<Type> types = const [CreateAttendanceRecordDto, _$CreateAttendanceRecordDto];

  @override
  final String wireName = r'CreateAttendanceRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAttendanceRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    if (object.sessionType != null) {
      yield r'session_type';
      yield serializers.serialize(
        object.sessionType,
        specifiedType: const FullType(CreateAttendanceRecordDtoSessionTypeEnum),
      );
    }
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAttendanceRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateAttendanceRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'class_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classId = valueDes;
          break;
        case r'date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.date = valueDes;
          break;
        case r'term_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termId = valueDes;
          break;
        case r'session_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateAttendanceRecordDtoSessionTypeEnum),
          ) as CreateAttendanceRecordDtoSessionTypeEnum;
          result.sessionType = valueDes;
          break;
        case r'subject_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectId = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  CreateAttendanceRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAttendanceRecordDtoBuilder();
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

class CreateAttendanceRecordDtoSessionTypeEnum extends EnumClass {

  /// Session type
  @BuiltValueEnumConst(wireName: r'morning')
  static const CreateAttendanceRecordDtoSessionTypeEnum morning = _$createAttendanceRecordDtoSessionTypeEnum_morning;
  /// Session type
  @BuiltValueEnumConst(wireName: r'afternoon')
  static const CreateAttendanceRecordDtoSessionTypeEnum afternoon = _$createAttendanceRecordDtoSessionTypeEnum_afternoon;
  /// Session type
  @BuiltValueEnumConst(wireName: r'full_day')
  static const CreateAttendanceRecordDtoSessionTypeEnum fullDay = _$createAttendanceRecordDtoSessionTypeEnum_fullDay;
  /// Session type
  @BuiltValueEnumConst(wireName: r'lesson')
  static const CreateAttendanceRecordDtoSessionTypeEnum lesson = _$createAttendanceRecordDtoSessionTypeEnum_lesson;

  static Serializer<CreateAttendanceRecordDtoSessionTypeEnum> get serializer => _$createAttendanceRecordDtoSessionTypeEnumSerializer;

  const CreateAttendanceRecordDtoSessionTypeEnum._(String name): super(name);

  static BuiltSet<CreateAttendanceRecordDtoSessionTypeEnum> get values => _$createAttendanceRecordDtoSessionTypeEnumValues;
  static CreateAttendanceRecordDtoSessionTypeEnum valueOf(String name) => _$createAttendanceRecordDtoSessionTypeEnumValueOf(name);
}

