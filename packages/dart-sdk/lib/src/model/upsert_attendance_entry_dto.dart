//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_attendance_entry_dto.g.dart';

/// UpsertAttendanceEntryDto
///
/// Properties:
/// * [attendanceRecordId] - Attendance record ID
/// * [studentId] - Student ID
/// * [status] - Attendance status
/// * [notes] - Notes or reason for absence
/// * [arrivalTime] - Arrival time (for late students)
/// * [correctionReason] - Required to change an existing mark on a committed register (a correction): why the mark changes. The prior value is kept.
@BuiltValue()
abstract class UpsertAttendanceEntryDto
    implements
        Built<UpsertAttendanceEntryDto, UpsertAttendanceEntryDtoBuilder> {
  /// Attendance record ID
  @BuiltValueField(wireName: r'attendance_record_id')
  String get attendanceRecordId;

  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Attendance status
  @BuiltValueField(wireName: r'status')
  UpsertAttendanceEntryDtoStatusEnum get status;
  // enum statusEnum {  present,  absent,  late,  excused,  half_day,  };

  /// Notes or reason for absence
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Arrival time (for late students)
  @BuiltValueField(wireName: r'arrival_time')
  String? get arrivalTime;

  /// Required to change an existing mark on a committed register (a correction): why the mark changes. The prior value is kept.
  @BuiltValueField(wireName: r'correction_reason')
  String? get correctionReason;

  UpsertAttendanceEntryDto._();

  factory UpsertAttendanceEntryDto([
    void updates(UpsertAttendanceEntryDtoBuilder b),
  ]) = _$UpsertAttendanceEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertAttendanceEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertAttendanceEntryDto> get serializer =>
      _$UpsertAttendanceEntryDtoSerializer();
}

class _$UpsertAttendanceEntryDtoSerializer
    implements PrimitiveSerializer<UpsertAttendanceEntryDto> {
  @override
  final Iterable<Type> types = const [
    UpsertAttendanceEntryDto,
    _$UpsertAttendanceEntryDto,
  ];

  @override
  final String wireName = r'UpsertAttendanceEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertAttendanceEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attendance_record_id';
    yield serializers.serialize(
      object.attendanceRecordId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UpsertAttendanceEntryDtoStatusEnum),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.arrivalTime != null) {
      yield r'arrival_time';
      yield serializers.serialize(
        object.arrivalTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.correctionReason != null) {
      yield r'correction_reason';
      yield serializers.serialize(
        object.correctionReason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertAttendanceEntryDto object, {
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
    required UpsertAttendanceEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attendance_record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attendanceRecordId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpsertAttendanceEntryDtoStatusEnum,
                    ),
                  )
                  as UpsertAttendanceEntryDtoStatusEnum;
          result.status = valueDes;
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
        case r'arrival_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.arrivalTime = valueDes;
          break;
        case r'correction_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertAttendanceEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertAttendanceEntryDtoBuilder();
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

class UpsertAttendanceEntryDtoStatusEnum extends EnumClass {
  /// Attendance status
  @BuiltValueEnumConst(wireName: r'present')
  static const UpsertAttendanceEntryDtoStatusEnum present =
      _$upsertAttendanceEntryDtoStatusEnum_present;

  /// Attendance status
  @BuiltValueEnumConst(wireName: r'absent')
  static const UpsertAttendanceEntryDtoStatusEnum absent =
      _$upsertAttendanceEntryDtoStatusEnum_absent;

  /// Attendance status
  @BuiltValueEnumConst(wireName: r'late')
  static const UpsertAttendanceEntryDtoStatusEnum late_ =
      _$upsertAttendanceEntryDtoStatusEnum_late_;

  /// Attendance status
  @BuiltValueEnumConst(wireName: r'excused')
  static const UpsertAttendanceEntryDtoStatusEnum excused =
      _$upsertAttendanceEntryDtoStatusEnum_excused;

  /// Attendance status
  @BuiltValueEnumConst(wireName: r'half_day')
  static const UpsertAttendanceEntryDtoStatusEnum halfDay =
      _$upsertAttendanceEntryDtoStatusEnum_halfDay;

  static Serializer<UpsertAttendanceEntryDtoStatusEnum> get serializer =>
      _$upsertAttendanceEntryDtoStatusEnumSerializer;

  const UpsertAttendanceEntryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpsertAttendanceEntryDtoStatusEnum> get values =>
      _$upsertAttendanceEntryDtoStatusEnumValues;
  static UpsertAttendanceEntryDtoStatusEnum valueOf(String name) =>
      _$upsertAttendanceEntryDtoStatusEnumValueOf(name);
}
