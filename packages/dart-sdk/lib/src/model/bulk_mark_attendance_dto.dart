//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_mark_attendance_dto.g.dart';

/// BulkMarkAttendanceDto
///
/// Properties:
/// * [classId] - Class ID
/// * [date] - Attendance date (within last 2 years, not future)
/// * [studentIds] - Array of student IDs to mark (max 100)
/// * [status] - Status to assign to all listed students
@BuiltValue()
abstract class BulkMarkAttendanceDto
    implements Built<BulkMarkAttendanceDto, BulkMarkAttendanceDtoBuilder> {
  /// Class ID
  @BuiltValueField(wireName: r'classId')
  String get classId;

  /// Attendance date (within last 2 years, not future)
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Array of student IDs to mark (max 100)
  @BuiltValueField(wireName: r'studentIds')
  BuiltList<String> get studentIds;

  /// Status to assign to all listed students
  @BuiltValueField(wireName: r'status')
  BulkMarkAttendanceDtoStatusEnum get status;
  // enum statusEnum {  present,  absent,  late,  excused,  };

  BulkMarkAttendanceDto._();

  factory BulkMarkAttendanceDto([
    void updates(BulkMarkAttendanceDtoBuilder b),
  ]) = _$BulkMarkAttendanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkMarkAttendanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkMarkAttendanceDto> get serializer =>
      _$BulkMarkAttendanceDtoSerializer();
}

class _$BulkMarkAttendanceDtoSerializer
    implements PrimitiveSerializer<BulkMarkAttendanceDto> {
  @override
  final Iterable<Type> types = const [
    BulkMarkAttendanceDto,
    _$BulkMarkAttendanceDto,
  ];

  @override
  final String wireName = r'BulkMarkAttendanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkMarkAttendanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'classId';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    yield r'studentIds';
    yield serializers.serialize(
      object.studentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(BulkMarkAttendanceDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkMarkAttendanceDto object, {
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
    required BulkMarkAttendanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'classId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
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
        case r'studentIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.studentIds.replace(valueDes);
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BulkMarkAttendanceDtoStatusEnum,
                    ),
                  )
                  as BulkMarkAttendanceDtoStatusEnum;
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
  BulkMarkAttendanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkMarkAttendanceDtoBuilder();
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

class BulkMarkAttendanceDtoStatusEnum extends EnumClass {
  /// Status to assign to all listed students
  @BuiltValueEnumConst(wireName: r'present')
  static const BulkMarkAttendanceDtoStatusEnum present =
      _$bulkMarkAttendanceDtoStatusEnum_present;

  /// Status to assign to all listed students
  @BuiltValueEnumConst(wireName: r'absent')
  static const BulkMarkAttendanceDtoStatusEnum absent =
      _$bulkMarkAttendanceDtoStatusEnum_absent;

  /// Status to assign to all listed students
  @BuiltValueEnumConst(wireName: r'late')
  static const BulkMarkAttendanceDtoStatusEnum late_ =
      _$bulkMarkAttendanceDtoStatusEnum_late_;

  /// Status to assign to all listed students
  @BuiltValueEnumConst(wireName: r'excused')
  static const BulkMarkAttendanceDtoStatusEnum excused =
      _$bulkMarkAttendanceDtoStatusEnum_excused;

  static Serializer<BulkMarkAttendanceDtoStatusEnum> get serializer =>
      _$bulkMarkAttendanceDtoStatusEnumSerializer;

  const BulkMarkAttendanceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<BulkMarkAttendanceDtoStatusEnum> get values =>
      _$bulkMarkAttendanceDtoStatusEnumValues;
  static BulkMarkAttendanceDtoStatusEnum valueOf(String name) =>
      _$bulkMarkAttendanceDtoStatusEnumValueOf(name);
}
