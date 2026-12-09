//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_investigation_view.g.dart';

/// EmploymentInvestigationView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [complaintId]
/// * [staffId]
/// * [investigatorStaffId]
/// * [intentId]
/// * [openedBy]
/// * [createdAt]
@BuiltValue()
abstract class EmploymentInvestigationView
    implements
        Built<EmploymentInvestigationView, EmploymentInvestigationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'complaint_id')
  String get complaintId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'investigator_staff_id')
  String get investigatorStaffId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'opened_by')
  String get openedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentInvestigationView._();

  factory EmploymentInvestigationView([
    void updates(EmploymentInvestigationViewBuilder b),
  ]) = _$EmploymentInvestigationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentInvestigationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentInvestigationView> get serializer =>
      _$EmploymentInvestigationViewSerializer();
}

class _$EmploymentInvestigationViewSerializer
    implements PrimitiveSerializer<EmploymentInvestigationView> {
  @override
  final Iterable<Type> types = const [
    EmploymentInvestigationView,
    _$EmploymentInvestigationView,
  ];

  @override
  final String wireName = r'EmploymentInvestigationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentInvestigationView object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'complaint_id';
    yield serializers.serialize(
      object.complaintId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'investigator_staff_id';
    yield serializers.serialize(
      object.investigatorStaffId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'opened_by';
    yield serializers.serialize(
      object.openedBy,
      specifiedType: const FullType(String),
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
    EmploymentInvestigationView object, {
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
    required EmploymentInvestigationViewBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'complaint_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.complaintId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'investigator_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.investigatorStaffId = valueDes;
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
        case r'opened_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.openedBy = valueDes;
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
  EmploymentInvestigationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentInvestigationViewBuilder();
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
