//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hostel_allocation_view_dto.g.dart';

/// HostelAllocationViewDto
///
/// Properties:
/// * [id]
/// * [hostelId]
/// * [roomId]
/// * [bedNumber]
/// * [semesterId]
/// * [studentProgramEnrollmentId]
/// * [status]
/// * [checkInDate]
/// * [checkOutDate]
@BuiltValue()
abstract class HostelAllocationViewDto
    implements Built<HostelAllocationViewDto, HostelAllocationViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'hostel_id')
  String get hostelId;

  @BuiltValueField(wireName: r'room_id')
  String get roomId;

  @BuiltValueField(wireName: r'bed_number')
  String? get bedNumber;

  @BuiltValueField(wireName: r'semester_id')
  String? get semesterId;

  @BuiltValueField(wireName: r'student_program_enrollment_id')
  String get studentProgramEnrollmentId;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'check_in_date')
  Date? get checkInDate;

  @BuiltValueField(wireName: r'check_out_date')
  Date? get checkOutDate;

  HostelAllocationViewDto._();

  factory HostelAllocationViewDto(
          [void updates(HostelAllocationViewDtoBuilder b)]) =
      _$HostelAllocationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HostelAllocationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HostelAllocationViewDto> get serializer =>
      _$HostelAllocationViewDtoSerializer();
}

class _$HostelAllocationViewDtoSerializer
    implements PrimitiveSerializer<HostelAllocationViewDto> {
  @override
  final Iterable<Type> types = const [
    HostelAllocationViewDto,
    _$HostelAllocationViewDto
  ];

  @override
  final String wireName = r'HostelAllocationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HostelAllocationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'hostel_id';
    yield serializers.serialize(
      object.hostelId,
      specifiedType: const FullType(String),
    );
    yield r'room_id';
    yield serializers.serialize(
      object.roomId,
      specifiedType: const FullType(String),
    );
    yield r'bed_number';
    yield object.bedNumber == null
        ? null
        : serializers.serialize(
            object.bedNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'semester_id';
    yield object.semesterId == null
        ? null
        : serializers.serialize(
            object.semesterId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'student_program_enrollment_id';
    yield serializers.serialize(
      object.studentProgramEnrollmentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'check_in_date';
    yield object.checkInDate == null
        ? null
        : serializers.serialize(
            object.checkInDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'check_out_date';
    yield object.checkOutDate == null
        ? null
        : serializers.serialize(
            object.checkOutDate,
            specifiedType: const FullType.nullable(Date),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    HostelAllocationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required HostelAllocationViewDtoBuilder result,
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
        case r'hostel_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hostelId = valueDes;
          break;
        case r'room_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roomId = valueDes;
          break;
        case r'bed_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.bedNumber = valueDes;
          break;
        case r'semester_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.semesterId = valueDes;
          break;
        case r'student_program_enrollment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentProgramEnrollmentId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'check_in_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.checkInDate = valueDes;
          break;
        case r'check_out_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.checkOutDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HostelAllocationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HostelAllocationViewDtoBuilder();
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
