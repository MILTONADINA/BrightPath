//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_transfer_row_dto.g.dart';

/// EmploymentTransferRowDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [organizationId] - Source (current employing) school
/// * [destinationOrganizationId]
/// * [effectiveDate]
/// * [effectiveTermsRef]
/// * [consentRef]
/// * [consentVerified]
/// * [legalRequirementRef]
/// * [sourcePolicyVersionId]
/// * [destinationPolicyVersionId]
/// * [priorTransferId]
/// * [recordedBy]
@BuiltValue()
abstract class EmploymentTransferRowDto
    implements
        Built<EmploymentTransferRowDto, EmploymentTransferRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Source (current employing) school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'destination_organization_id')
  String get destinationOrganizationId;

  @BuiltValueField(wireName: r'effective_date')
  Date get effectiveDate;

  @BuiltValueField(wireName: r'effective_terms_ref')
  String get effectiveTermsRef;

  @BuiltValueField(wireName: r'consent_ref')
  String? get consentRef;

  @BuiltValueField(wireName: r'consent_verified')
  bool get consentVerified;

  @BuiltValueField(wireName: r'legal_requirement_ref')
  String? get legalRequirementRef;

  @BuiltValueField(wireName: r'source_policy_version_id')
  String get sourcePolicyVersionId;

  @BuiltValueField(wireName: r'destination_policy_version_id')
  String get destinationPolicyVersionId;

  @BuiltValueField(wireName: r'prior_transfer_id')
  String? get priorTransferId;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  EmploymentTransferRowDto._();

  factory EmploymentTransferRowDto([
    void updates(EmploymentTransferRowDtoBuilder b),
  ]) = _$EmploymentTransferRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentTransferRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentTransferRowDto> get serializer =>
      _$EmploymentTransferRowDtoSerializer();
}

class _$EmploymentTransferRowDtoSerializer
    implements PrimitiveSerializer<EmploymentTransferRowDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentTransferRowDto,
    _$EmploymentTransferRowDto,
  ];

  @override
  final String wireName = r'EmploymentTransferRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentTransferRowDto object, {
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
    yield r'destination_organization_id';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(Date),
    );
    yield r'effective_terms_ref';
    yield serializers.serialize(
      object.effectiveTermsRef,
      specifiedType: const FullType(String),
    );
    yield r'consent_ref';
    yield object.consentRef == null
        ? null
        : serializers.serialize(
            object.consentRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'consent_verified';
    yield serializers.serialize(
      object.consentVerified,
      specifiedType: const FullType(bool),
    );
    yield r'legal_requirement_ref';
    yield object.legalRequirementRef == null
        ? null
        : serializers.serialize(
            object.legalRequirementRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_policy_version_id';
    yield serializers.serialize(
      object.sourcePolicyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'destination_policy_version_id';
    yield serializers.serialize(
      object.destinationPolicyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'prior_transfer_id';
    yield object.priorTransferId == null
        ? null
        : serializers.serialize(
            object.priorTransferId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentTransferRowDto object, {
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
    required EmploymentTransferRowDtoBuilder result,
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
        case r'destination_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationOrganizationId = valueDes;
          break;
        case r'effective_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveDate = valueDes;
          break;
        case r'effective_terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveTermsRef = valueDes;
          break;
        case r'consent_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.consentRef = valueDes;
          break;
        case r'consent_verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.consentVerified = valueDes;
          break;
        case r'legal_requirement_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.legalRequirementRef = valueDes;
          break;
        case r'source_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourcePolicyVersionId = valueDes;
          break;
        case r'destination_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationPolicyVersionId = valueDes;
          break;
        case r'prior_transfer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorTransferId = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentTransferRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentTransferRowDtoBuilder();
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
