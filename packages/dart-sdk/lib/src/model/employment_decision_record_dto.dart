//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_decision_record_dto.g.dart';

/// EmploymentDecisionRecordDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [organizationId]
/// * [decisionKind]
/// * [complaintId]
/// * [findingId]
/// * [redundancyProposalId]
/// * [responseId]
/// * [waiverId]
/// * [policyVersionId]
/// * [reasonsRef]
/// * [effectiveAt]
/// * [decidedBy]
@BuiltValue()
abstract class EmploymentDecisionRecordDto
    implements
        Built<EmploymentDecisionRecordDto, EmploymentDecisionRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'decision_kind')
  EmploymentDecisionRecordDtoDecisionKindEnum get decisionKind;
  // enum decisionKindEnum {  sanction,  dismissal,  redundancy,  };

  @BuiltValueField(wireName: r'complaint_id')
  String? get complaintId;

  @BuiltValueField(wireName: r'finding_id')
  String? get findingId;

  @BuiltValueField(wireName: r'redundancy_proposal_id')
  String? get redundancyProposalId;

  @BuiltValueField(wireName: r'response_id')
  String? get responseId;

  @BuiltValueField(wireName: r'waiver_id')
  String? get waiverId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'reasons_ref')
  String get reasonsRef;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  EmploymentDecisionRecordDto._();

  factory EmploymentDecisionRecordDto([
    void updates(EmploymentDecisionRecordDtoBuilder b),
  ]) = _$EmploymentDecisionRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentDecisionRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentDecisionRecordDto> get serializer =>
      _$EmploymentDecisionRecordDtoSerializer();
}

class _$EmploymentDecisionRecordDtoSerializer
    implements PrimitiveSerializer<EmploymentDecisionRecordDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentDecisionRecordDto,
    _$EmploymentDecisionRecordDto,
  ];

  @override
  final String wireName = r'EmploymentDecisionRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentDecisionRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'decision_kind';
    yield serializers.serialize(
      object.decisionKind,
      specifiedType: const FullType(
        EmploymentDecisionRecordDtoDecisionKindEnum,
      ),
    );
    yield r'complaint_id';
    yield object.complaintId == null
        ? null
        : serializers.serialize(
            object.complaintId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'finding_id';
    yield object.findingId == null
        ? null
        : serializers.serialize(
            object.findingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'redundancy_proposal_id';
    yield object.redundancyProposalId == null
        ? null
        : serializers.serialize(
            object.redundancyProposalId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'response_id';
    yield object.responseId == null
        ? null
        : serializers.serialize(
            object.responseId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'waiver_id';
    yield object.waiverId == null
        ? null
        : serializers.serialize(
            object.waiverId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'reasons_ref';
    yield serializers.serialize(
      object.reasonsRef,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'decided_by';
    yield serializers.serialize(
      object.decidedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentDecisionRecordDto object, {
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
    required EmploymentDecisionRecordDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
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
        case r'decision_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentDecisionRecordDtoDecisionKindEnum,
                    ),
                  )
                  as EmploymentDecisionRecordDtoDecisionKindEnum;
          result.decisionKind = valueDes;
          break;
        case r'complaint_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.complaintId = valueDes;
          break;
        case r'finding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.findingId = valueDes;
          break;
        case r'redundancy_proposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.redundancyProposalId = valueDes;
          break;
        case r'response_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.responseId = valueDes;
          break;
        case r'waiver_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.waiverId = valueDes;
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
        case r'reasons_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonsRef = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decidedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentDecisionRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentDecisionRecordDtoBuilder();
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

class EmploymentDecisionRecordDtoDecisionKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sanction')
  static const EmploymentDecisionRecordDtoDecisionKindEnum sanction =
      _$employmentDecisionRecordDtoDecisionKindEnum_sanction;
  @BuiltValueEnumConst(wireName: r'dismissal')
  static const EmploymentDecisionRecordDtoDecisionKindEnum dismissal =
      _$employmentDecisionRecordDtoDecisionKindEnum_dismissal;
  @BuiltValueEnumConst(wireName: r'redundancy')
  static const EmploymentDecisionRecordDtoDecisionKindEnum redundancy =
      _$employmentDecisionRecordDtoDecisionKindEnum_redundancy;

  static Serializer<EmploymentDecisionRecordDtoDecisionKindEnum>
  get serializer => _$employmentDecisionRecordDtoDecisionKindEnumSerializer;

  const EmploymentDecisionRecordDtoDecisionKindEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentDecisionRecordDtoDecisionKindEnum> get values =>
      _$employmentDecisionRecordDtoDecisionKindEnumValues;
  static EmploymentDecisionRecordDtoDecisionKindEnum valueOf(String name) =>
      _$employmentDecisionRecordDtoDecisionKindEnumValueOf(name);
}
