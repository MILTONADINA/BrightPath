//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_sitting_attendance_dto.g.dart';

/// RecordSittingAttendanceDto
///
/// Properties:
/// * [registrationId] - Candidate registration
/// * [attendanceStatus]
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordSittingAttendanceDto
    implements
        Built<RecordSittingAttendanceDto, RecordSittingAttendanceDtoBuilder> {
  /// Candidate registration
  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'attendance_status')
  RecordSittingAttendanceDtoAttendanceStatusEnum get attendanceStatus;
  // enum attendanceStatusEnum {  present,  absent,  late,  };

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordSittingAttendanceDto._();

  factory RecordSittingAttendanceDto([
    void updates(RecordSittingAttendanceDtoBuilder b),
  ]) = _$RecordSittingAttendanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSittingAttendanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSittingAttendanceDto> get serializer =>
      _$RecordSittingAttendanceDtoSerializer();
}

class _$RecordSittingAttendanceDtoSerializer
    implements PrimitiveSerializer<RecordSittingAttendanceDto> {
  @override
  final Iterable<Type> types = const [
    RecordSittingAttendanceDto,
    _$RecordSittingAttendanceDto,
  ];

  @override
  final String wireName = r'RecordSittingAttendanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSittingAttendanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'attendance_status';
    yield serializers.serialize(
      object.attendanceStatus,
      specifiedType: const FullType(
        RecordSittingAttendanceDtoAttendanceStatusEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSittingAttendanceDto object, {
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
    required RecordSittingAttendanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'attendance_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordSittingAttendanceDtoAttendanceStatusEnum,
                    ),
                  )
                  as RecordSittingAttendanceDtoAttendanceStatusEnum;
          result.attendanceStatus = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSittingAttendanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSittingAttendanceDtoBuilder();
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

class RecordSittingAttendanceDtoAttendanceStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const RecordSittingAttendanceDtoAttendanceStatusEnum present =
      _$recordSittingAttendanceDtoAttendanceStatusEnum_present;
  @BuiltValueEnumConst(wireName: r'absent')
  static const RecordSittingAttendanceDtoAttendanceStatusEnum absent =
      _$recordSittingAttendanceDtoAttendanceStatusEnum_absent;
  @BuiltValueEnumConst(wireName: r'late')
  static const RecordSittingAttendanceDtoAttendanceStatusEnum late_ =
      _$recordSittingAttendanceDtoAttendanceStatusEnum_late_;

  static Serializer<RecordSittingAttendanceDtoAttendanceStatusEnum>
  get serializer => _$recordSittingAttendanceDtoAttendanceStatusEnumSerializer;

  const RecordSittingAttendanceDtoAttendanceStatusEnum._(String name)
    : super(name);

  static BuiltSet<RecordSittingAttendanceDtoAttendanceStatusEnum> get values =>
      _$recordSittingAttendanceDtoAttendanceStatusEnumValues;
  static RecordSittingAttendanceDtoAttendanceStatusEnum valueOf(String name) =>
      _$recordSittingAttendanceDtoAttendanceStatusEnumValueOf(name);
}
