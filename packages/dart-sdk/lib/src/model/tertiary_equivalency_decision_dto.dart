//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_equivalency_decision_dto.g.dart';

/// TertiaryEquivalencyDecisionDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [caseId]
/// * [credentialHash] - SHA-256 of the exact credential evaluated
/// * [credentialState]
/// * [criteriaVersionId] - Exact programme criteria (policy) version
/// * [outcome]
/// * [safeReason] - Safe reason shown to the applicant
/// * [supersedesId] - The decision this one corrects (required once one exists)
@BuiltValue()
abstract class TertiaryEquivalencyDecisionDto
    implements
        Built<
          TertiaryEquivalencyDecisionDto,
          TertiaryEquivalencyDecisionDtoBuilder
        > {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  /// SHA-256 of the exact credential evaluated
  @BuiltValueField(wireName: r'credential_hash')
  String get credentialHash;

  @BuiltValueField(wireName: r'credential_state')
  TertiaryEquivalencyDecisionDtoCredentialStateEnum get credentialState;
  // enum credentialStateEnum {  VERIFIED,  STALE,  DISPUTED,  SUBSTITUTED,  };

  /// Exact programme criteria (policy) version
  @BuiltValueField(wireName: r'criteria_version_id')
  String get criteriaVersionId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryEquivalencyDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  EQUIVALENT,  PENDING,  REFUSED,  };

  /// Safe reason shown to the applicant
  @BuiltValueField(wireName: r'safe_reason')
  String get safeReason;

  /// The decision this one corrects (required once one exists)
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryEquivalencyDecisionDto._();

  factory TertiaryEquivalencyDecisionDto([
    void updates(TertiaryEquivalencyDecisionDtoBuilder b),
  ]) = _$TertiaryEquivalencyDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEquivalencyDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEquivalencyDecisionDto> get serializer =>
      _$TertiaryEquivalencyDecisionDtoSerializer();
}

class _$TertiaryEquivalencyDecisionDtoSerializer
    implements PrimitiveSerializer<TertiaryEquivalencyDecisionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryEquivalencyDecisionDto,
    _$TertiaryEquivalencyDecisionDto,
  ];

  @override
  final String wireName = r'TertiaryEquivalencyDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEquivalencyDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'credential_hash';
    yield serializers.serialize(
      object.credentialHash,
      specifiedType: const FullType(String),
    );
    yield r'credential_state';
    yield serializers.serialize(
      object.credentialState,
      specifiedType: const FullType(
        TertiaryEquivalencyDecisionDtoCredentialStateEnum,
      ),
    );
    yield r'criteria_version_id';
    yield serializers.serialize(
      object.criteriaVersionId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TertiaryEquivalencyDecisionDtoOutcomeEnum),
    );
    yield r'safe_reason';
    yield serializers.serialize(
      object.safeReason,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryEquivalencyDecisionDto object, {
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
    required TertiaryEquivalencyDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'credential_hash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.credentialHash = valueDes;
          break;
        case r'credential_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryEquivalencyDecisionDtoCredentialStateEnum,
                    ),
                  )
                  as TertiaryEquivalencyDecisionDtoCredentialStateEnum;
          result.credentialState = valueDes;
          break;
        case r'criteria_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.criteriaVersionId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryEquivalencyDecisionDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryEquivalencyDecisionDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'safe_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safeReason = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryEquivalencyDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEquivalencyDecisionDtoBuilder();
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

class TertiaryEquivalencyDecisionDtoCredentialStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const TertiaryEquivalencyDecisionDtoCredentialStateEnum VERIFIED =
      _$tertiaryEquivalencyDecisionDtoCredentialStateEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'STALE')
  static const TertiaryEquivalencyDecisionDtoCredentialStateEnum STALE =
      _$tertiaryEquivalencyDecisionDtoCredentialStateEnum_STALE;
  @BuiltValueEnumConst(wireName: r'DISPUTED')
  static const TertiaryEquivalencyDecisionDtoCredentialStateEnum DISPUTED =
      _$tertiaryEquivalencyDecisionDtoCredentialStateEnum_DISPUTED;
  @BuiltValueEnumConst(wireName: r'SUBSTITUTED')
  static const TertiaryEquivalencyDecisionDtoCredentialStateEnum SUBSTITUTED =
      _$tertiaryEquivalencyDecisionDtoCredentialStateEnum_SUBSTITUTED;

  static Serializer<TertiaryEquivalencyDecisionDtoCredentialStateEnum>
  get serializer =>
      _$tertiaryEquivalencyDecisionDtoCredentialStateEnumSerializer;

  const TertiaryEquivalencyDecisionDtoCredentialStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryEquivalencyDecisionDtoCredentialStateEnum>
  get values => _$tertiaryEquivalencyDecisionDtoCredentialStateEnumValues;
  static TertiaryEquivalencyDecisionDtoCredentialStateEnum valueOf(
    String name,
  ) => _$tertiaryEquivalencyDecisionDtoCredentialStateEnumValueOf(name);
}

class TertiaryEquivalencyDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EQUIVALENT')
  static const TertiaryEquivalencyDecisionDtoOutcomeEnum EQUIVALENT =
      _$tertiaryEquivalencyDecisionDtoOutcomeEnum_EQUIVALENT;
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const TertiaryEquivalencyDecisionDtoOutcomeEnum PENDING =
      _$tertiaryEquivalencyDecisionDtoOutcomeEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const TertiaryEquivalencyDecisionDtoOutcomeEnum REFUSED =
      _$tertiaryEquivalencyDecisionDtoOutcomeEnum_REFUSED;

  static Serializer<TertiaryEquivalencyDecisionDtoOutcomeEnum> get serializer =>
      _$tertiaryEquivalencyDecisionDtoOutcomeEnumSerializer;

  const TertiaryEquivalencyDecisionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryEquivalencyDecisionDtoOutcomeEnum> get values =>
      _$tertiaryEquivalencyDecisionDtoOutcomeEnumValues;
  static TertiaryEquivalencyDecisionDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryEquivalencyDecisionDtoOutcomeEnumValueOf(name);
}
