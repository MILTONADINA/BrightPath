//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transport_route_stop_row_dto.dart';
import 'package:brightpath_api/src/model/assigned_student_identity_dto.dart';
import 'package:brightpath_api/src/model/transport_route_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_assignment_list_item_dto.g.dart';

/// TransportAssignmentListItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [routeId]
/// * [stopId]
/// * [academicYearId]
/// * [startDate]
/// * [endDate]
/// * [isActive]
/// * [createdAt]
/// * [updatedAt]
/// * [students]
/// * [transportRoutes]
/// * [routeStops]
@BuiltValue()
abstract class TransportAssignmentListItemDto
    implements
        Built<
          TransportAssignmentListItemDto,
          TransportAssignmentListItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'route_id')
  String get routeId;

  @BuiltValueField(wireName: r'stop_id')
  String? get stopId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'start_date')
  DateTime get startDate;

  @BuiltValueField(wireName: r'end_date')
  DateTime? get endDate;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'students')
  AssignedStudentIdentityDto get students;

  @BuiltValueField(wireName: r'transport_routes')
  TransportRouteRowDto get transportRoutes;

  @BuiltValueField(wireName: r'route_stops')
  TransportRouteStopRowDto? get routeStops;

  TransportAssignmentListItemDto._();

  factory TransportAssignmentListItemDto([
    void updates(TransportAssignmentListItemDtoBuilder b),
  ]) = _$TransportAssignmentListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportAssignmentListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportAssignmentListItemDto> get serializer =>
      _$TransportAssignmentListItemDtoSerializer();
}

class _$TransportAssignmentListItemDtoSerializer
    implements PrimitiveSerializer<TransportAssignmentListItemDto> {
  @override
  final Iterable<Type> types = const [
    TransportAssignmentListItemDto,
    _$TransportAssignmentListItemDto,
  ];

  @override
  final String wireName = r'TransportAssignmentListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportAssignmentListItemDto object, {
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
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'route_id';
    yield serializers.serialize(
      object.routeId,
      specifiedType: const FullType(String),
    );
    yield r'stop_id';
    yield object.stopId == null
        ? null
        : serializers.serialize(
            object.stopId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'end_date';
    yield object.endDate == null
        ? null
        : serializers.serialize(
            object.endDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(AssignedStudentIdentityDto),
    );
    yield r'transport_routes';
    yield serializers.serialize(
      object.transportRoutes,
      specifiedType: const FullType(TransportRouteRowDto),
    );
    yield r'route_stops';
    yield object.routeStops == null
        ? null
        : serializers.serialize(
            object.routeStops,
            specifiedType: const FullType.nullable(TransportRouteStopRowDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportAssignmentListItemDto object, {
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
    required TransportAssignmentListItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssignedStudentIdentityDto),
                  )
                  as AssignedStudentIdentityDto;
          result.students.replace(valueDes);
          break;
        case r'transport_routes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TransportRouteRowDto),
                  )
                  as TransportRouteRowDto;
          result.transportRoutes.replace(valueDes);
          break;
        case r'route_stops':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TransportRouteStopRowDto,
                    ),
                  )
                  as TransportRouteStopRowDto?;
          if (valueDes == null) continue;
          result.routeStops.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportAssignmentListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportAssignmentListItemDtoBuilder();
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
