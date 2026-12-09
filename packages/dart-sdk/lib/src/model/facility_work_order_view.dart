//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'facility_work_order_view.g.dart';

/// FacilityWorkOrderView
///
/// Properties:
/// * [id]
/// * [typeCode]
/// * [title]
/// * [locationLabel]
/// * [linkedSecurityIncidentId]
/// * [linkedMaintenanceRequestId]
/// * [status]
/// * [createdBy]
/// * [assigneeId]
/// * [approverId]
/// * [completedBy]
/// * [completedAt]
/// * [siteSafety] - Only a separately recorded safety decision sets this
/// * [createdAt]
@BuiltValue()
abstract class FacilityWorkOrderView
    implements Built<FacilityWorkOrderView, FacilityWorkOrderViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'type_code')
  String get typeCode;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'location_label')
  String get locationLabel;

  @BuiltValueField(wireName: r'linked_security_incident_id')
  String? get linkedSecurityIncidentId;

  @BuiltValueField(wireName: r'linked_maintenance_request_id')
  String? get linkedMaintenanceRequestId;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'assignee_id')
  String? get assigneeId;

  @BuiltValueField(wireName: r'approver_id')
  String? get approverId;

  @BuiltValueField(wireName: r'completed_by')
  String? get completedBy;

  @BuiltValueField(wireName: r'completed_at')
  DateTime? get completedAt;

  /// Only a separately recorded safety decision sets this
  @BuiltValueField(wireName: r'site_safety')
  FacilityWorkOrderViewSiteSafetyEnum get siteSafety;
  // enum siteSafetyEnum {  not_decided,  decided_safe,  decided_not_safe,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  FacilityWorkOrderView._();

  factory FacilityWorkOrderView([
    void updates(FacilityWorkOrderViewBuilder b),
  ]) = _$FacilityWorkOrderView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FacilityWorkOrderViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FacilityWorkOrderView> get serializer =>
      _$FacilityWorkOrderViewSerializer();
}

class _$FacilityWorkOrderViewSerializer
    implements PrimitiveSerializer<FacilityWorkOrderView> {
  @override
  final Iterable<Type> types = const [
    FacilityWorkOrderView,
    _$FacilityWorkOrderView,
  ];

  @override
  final String wireName = r'FacilityWorkOrderView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FacilityWorkOrderView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'type_code';
    yield serializers.serialize(
      object.typeCode,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'location_label';
    yield serializers.serialize(
      object.locationLabel,
      specifiedType: const FullType(String),
    );
    yield r'linked_security_incident_id';
    yield object.linkedSecurityIncidentId == null
        ? null
        : serializers.serialize(
            object.linkedSecurityIncidentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'linked_maintenance_request_id';
    yield object.linkedMaintenanceRequestId == null
        ? null
        : serializers.serialize(
            object.linkedMaintenanceRequestId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'assignee_id';
    yield object.assigneeId == null
        ? null
        : serializers.serialize(
            object.assigneeId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approver_id';
    yield object.approverId == null
        ? null
        : serializers.serialize(
            object.approverId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'completed_by';
    yield object.completedBy == null
        ? null
        : serializers.serialize(
            object.completedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'completed_at';
    yield object.completedAt == null
        ? null
        : serializers.serialize(
            object.completedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'site_safety';
    yield serializers.serialize(
      object.siteSafety,
      specifiedType: const FullType(FacilityWorkOrderViewSiteSafetyEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FacilityWorkOrderView object, {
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
    required FacilityWorkOrderViewBuilder result,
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
        case r'type_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.typeCode = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'location_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locationLabel = valueDes;
          break;
        case r'linked_security_incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.linkedSecurityIncidentId = valueDes;
          break;
        case r'linked_maintenance_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.linkedMaintenanceRequestId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'assignee_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.assigneeId = valueDes;
          break;
        case r'approver_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approverId = valueDes;
          break;
        case r'completed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.completedBy = valueDes;
          break;
        case r'completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.completedAt = valueDes;
          break;
        case r'site_safety':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FacilityWorkOrderViewSiteSafetyEnum,
                    ),
                  )
                  as FacilityWorkOrderViewSiteSafetyEnum;
          result.siteSafety = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FacilityWorkOrderView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FacilityWorkOrderViewBuilder();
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

class FacilityWorkOrderViewSiteSafetyEnum extends EnumClass {
  /// Only a separately recorded safety decision sets this
  @BuiltValueEnumConst(wireName: r'not_decided')
  static const FacilityWorkOrderViewSiteSafetyEnum notDecided =
      _$facilityWorkOrderViewSiteSafetyEnum_notDecided;

  /// Only a separately recorded safety decision sets this
  @BuiltValueEnumConst(wireName: r'decided_safe')
  static const FacilityWorkOrderViewSiteSafetyEnum decidedSafe =
      _$facilityWorkOrderViewSiteSafetyEnum_decidedSafe;

  /// Only a separately recorded safety decision sets this
  @BuiltValueEnumConst(wireName: r'decided_not_safe')
  static const FacilityWorkOrderViewSiteSafetyEnum decidedNotSafe =
      _$facilityWorkOrderViewSiteSafetyEnum_decidedNotSafe;

  static Serializer<FacilityWorkOrderViewSiteSafetyEnum> get serializer =>
      _$facilityWorkOrderViewSiteSafetyEnumSerializer;

  const FacilityWorkOrderViewSiteSafetyEnum._(String name) : super(name);

  static BuiltSet<FacilityWorkOrderViewSiteSafetyEnum> get values =>
      _$facilityWorkOrderViewSiteSafetyEnumValues;
  static FacilityWorkOrderViewSiteSafetyEnum valueOf(String name) =>
      _$facilityWorkOrderViewSiteSafetyEnumValueOf(name);
}
