//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_transfer_record_dto.g.dart';

/// EmploymentTransferRecordDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same transfer
/// * [destinationOrganizationId] - Destination school (organization) in the same tenant
/// * [jurisdiction] - Jurisdiction of the transfer policy, e.g. KE or NG-LA
/// * [effectiveDate] - Effective date (YYYY-MM-DD)
/// * [effectiveTermsRef] - Reference to the effective employment terms at the destination
/// * [consentRef] - Reference to the employee's consent record
/// * [consentVerified] - The consent was verified (required for consent to count)
/// * [legalRequirementRef] - Reference to the legal requirement for the transfer, when not consent-based
@BuiltValue()
abstract class EmploymentTransferRecordDto
    implements
        Built<EmploymentTransferRecordDto, EmploymentTransferRecordDtoBuilder> {
  /// Client-generated intent id; a replay returns the same transfer
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Destination school (organization) in the same tenant
  @BuiltValueField(wireName: r'destination_organization_id')
  String get destinationOrganizationId;

  /// Jurisdiction of the transfer policy, e.g. KE or NG-LA
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  /// Effective date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_date')
  String get effectiveDate;

  /// Reference to the effective employment terms at the destination
  @BuiltValueField(wireName: r'effective_terms_ref')
  String get effectiveTermsRef;

  /// Reference to the employee's consent record
  @BuiltValueField(wireName: r'consent_ref')
  String? get consentRef;

  /// The consent was verified (required for consent to count)
  @BuiltValueField(wireName: r'consent_verified')
  bool? get consentVerified;

  /// Reference to the legal requirement for the transfer, when not consent-based
  @BuiltValueField(wireName: r'legal_requirement_ref')
  String? get legalRequirementRef;

  EmploymentTransferRecordDto._();

  factory EmploymentTransferRecordDto([
    void updates(EmploymentTransferRecordDtoBuilder b),
  ]) = _$EmploymentTransferRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentTransferRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentTransferRecordDto> get serializer =>
      _$EmploymentTransferRecordDtoSerializer();
}

class _$EmploymentTransferRecordDtoSerializer
    implements PrimitiveSerializer<EmploymentTransferRecordDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentTransferRecordDto,
    _$EmploymentTransferRecordDto,
  ];

  @override
  final String wireName = r'EmploymentTransferRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentTransferRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'destination_organization_id';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(String),
    );
    yield r'effective_terms_ref';
    yield serializers.serialize(
      object.effectiveTermsRef,
      specifiedType: const FullType(String),
    );
    if (object.consentRef != null) {
      yield r'consent_ref';
      yield serializers.serialize(
        object.consentRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.consentVerified != null) {
      yield r'consent_verified';
      yield serializers.serialize(
        object.consentVerified,
        specifiedType: const FullType(bool),
      );
    }
    if (object.legalRequirementRef != null) {
      yield r'legal_requirement_ref';
      yield serializers.serialize(
        object.legalRequirementRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentTransferRecordDto object, {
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
    required EmploymentTransferRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'effective_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.legalRequirementRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentTransferRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentTransferRecordDtoBuilder();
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
