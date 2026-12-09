//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/trip_assignment_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_student_response_dto.g.dart';

/// AssignStudentResponseDto
///
/// Properties:
/// * [assignment] - Present for a trip seat (tripId given)
/// * [replayed] - Trip seat only: true when the first result is returned again
/// * [id] - Route assignment only: the created assignment id
/// * [tenantId] - Route assignment only: the created row (all fields below)
/// * [studentId] - Route assignment only
/// * [routeId] - Route assignment only
/// * [stopId] - Route assignment only
/// * [academicYearId] - Route assignment only
/// * [startDate] - Route assignment only (@db.Date)
/// * [endDate] - Route assignment only (@db.Date)
/// * [isActive] - Route assignment only
/// * [createdAt] - Route assignment only
/// * [updatedAt] - Route assignment only
@BuiltValue()
abstract class AssignStudentResponseDto
    implements
        Built<AssignStudentResponseDto, AssignStudentResponseDtoBuilder> {
  /// Present for a trip seat (tripId given)
  @BuiltValueField(wireName: r'assignment')
  TripAssignmentViewDto? get assignment;

  /// Trip seat only: true when the first result is returned again
  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  /// Route assignment only: the created assignment id
  @BuiltValueField(wireName: r'id')
  String? get id;

  /// Route assignment only: the created row (all fields below)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Route assignment only
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Route assignment only
  @BuiltValueField(wireName: r'route_id')
  String? get routeId;

  /// Route assignment only
  @BuiltValueField(wireName: r'stop_id')
  String? get stopId;

  /// Route assignment only
  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  /// Route assignment only (@db.Date)
  @BuiltValueField(wireName: r'start_date')
  DateTime? get startDate;

  /// Route assignment only (@db.Date)
  @BuiltValueField(wireName: r'end_date')
  DateTime? get endDate;

  /// Route assignment only
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Route assignment only
  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  /// Route assignment only
  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  AssignStudentResponseDto._();

  factory AssignStudentResponseDto([
    void updates(AssignStudentResponseDtoBuilder b),
  ]) = _$AssignStudentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignStudentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignStudentResponseDto> get serializer =>
      _$AssignStudentResponseDtoSerializer();
}

class _$AssignStudentResponseDtoSerializer
    implements PrimitiveSerializer<AssignStudentResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssignStudentResponseDto,
    _$AssignStudentResponseDto,
  ];

  @override
  final String wireName = r'AssignStudentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignStudentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.assignment != null) {
      yield r'assignment';
      yield serializers.serialize(
        object.assignment,
        specifiedType: const FullType(TripAssignmentViewDto),
      );
    }
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.routeId != null) {
      yield r'route_id';
      yield serializers.serialize(
        object.routeId,
        specifiedType: const FullType(String),
      );
    }
    if (object.stopId != null) {
      yield r'stop_id';
      yield serializers.serialize(
        object.stopId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.academicYearId != null) {
      yield r'academic_year_id';
      yield serializers.serialize(
        object.academicYearId,
        specifiedType: const FullType(String),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.createdAt != null) {
      yield r'created_at';
      yield serializers.serialize(
        object.createdAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.updatedAt != null) {
      yield r'updated_at';
      yield serializers.serialize(
        object.updatedAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignStudentResponseDto object, {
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
    required AssignStudentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TripAssignmentViewDto),
                  )
                  as TripAssignmentViewDto;
          result.assignment.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'route_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeId = valueDes;
          break;
        case r'stop_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.stopId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endDate = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignStudentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignStudentResponseDtoBuilder();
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
