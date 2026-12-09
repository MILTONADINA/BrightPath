//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_redundancy_proposal_view.g.dart';

/// EmploymentRedundancyProposalView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [staffId]
/// * [intentId]
/// * [policyVersionId]
/// * [consultationRef]
/// * [evidenceVersionRef]
/// * [employeeResponseRef]
/// * [reasonsRef]
/// * [appealWindowRef]
/// * [proposedBy]
/// * [createdAt]
@BuiltValue()
abstract class EmploymentRedundancyProposalView
    implements
        Built<
          EmploymentRedundancyProposalView,
          EmploymentRedundancyProposalViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'consultation_ref')
  String get consultationRef;

  @BuiltValueField(wireName: r'evidence_version_ref')
  String get evidenceVersionRef;

  @BuiltValueField(wireName: r'employee_response_ref')
  String get employeeResponseRef;

  @BuiltValueField(wireName: r'reasons_ref')
  String get reasonsRef;

  @BuiltValueField(wireName: r'appeal_window_ref')
  String get appealWindowRef;

  @BuiltValueField(wireName: r'proposed_by')
  String get proposedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentRedundancyProposalView._();

  factory EmploymentRedundancyProposalView([
    void updates(EmploymentRedundancyProposalViewBuilder b),
  ]) = _$EmploymentRedundancyProposalView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRedundancyProposalViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRedundancyProposalView> get serializer =>
      _$EmploymentRedundancyProposalViewSerializer();
}

class _$EmploymentRedundancyProposalViewSerializer
    implements PrimitiveSerializer<EmploymentRedundancyProposalView> {
  @override
  final Iterable<Type> types = const [
    EmploymentRedundancyProposalView,
    _$EmploymentRedundancyProposalView,
  ];

  @override
  final String wireName = r'EmploymentRedundancyProposalView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRedundancyProposalView object, {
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
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'consultation_ref';
    yield serializers.serialize(
      object.consultationRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_version_ref';
    yield serializers.serialize(
      object.evidenceVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'employee_response_ref';
    yield serializers.serialize(
      object.employeeResponseRef,
      specifiedType: const FullType(String),
    );
    yield r'reasons_ref';
    yield serializers.serialize(
      object.reasonsRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_window_ref';
    yield serializers.serialize(
      object.appealWindowRef,
      specifiedType: const FullType(String),
    );
    yield r'proposed_by';
    yield serializers.serialize(
      object.proposedBy,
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
    EmploymentRedundancyProposalView object, {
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
    required EmploymentRedundancyProposalViewBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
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
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'consultation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consultationRef = valueDes;
          break;
        case r'evidence_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceVersionRef = valueDes;
          break;
        case r'employee_response_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeResponseRef = valueDes;
          break;
        case r'reasons_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonsRef = valueDes;
          break;
        case r'appeal_window_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealWindowRef = valueDes;
          break;
        case r'proposed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proposedBy = valueDes;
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
  EmploymentRedundancyProposalView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRedundancyProposalViewBuilder();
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
