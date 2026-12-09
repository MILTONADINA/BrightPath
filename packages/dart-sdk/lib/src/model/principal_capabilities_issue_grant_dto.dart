//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_issue_grant_dto.g.dart';

/// PrincipalCapabilitiesIssueGrantDto
///
/// Properties:
/// * [intentId] - Client intent; a retry with the same body returns the same grant
/// * [principalId] - The principal receiving the grant (never the caller)
/// * [scopeKind]
/// * [organizationId] - Leaf school; required when scope_kind is SCHOOL
/// * [operations] - Exact catalogued operation ids
/// * [purposes] - Allowed purposes; empty means any not forbidden
/// * [forbiddenPurposes] - Purposes this grant forbids
/// * [mfaCondition]
/// * [delegable] - Whether the holder may pass these operations on
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [grantorAuthorityStamp] - authority_stamp from the delegable read; a changed grantor is refused as stale
@BuiltValue()
abstract class PrincipalCapabilitiesIssueGrantDto
    implements
        Built<
          PrincipalCapabilitiesIssueGrantDto,
          PrincipalCapabilitiesIssueGrantDtoBuilder
        > {
  /// Client intent; a retry with the same body returns the same grant
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The principal receiving the grant (never the caller)
  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'scope_kind')
  PrincipalCapabilitiesIssueGrantDtoScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  SCHOOL,  TENANT,  };

  /// Leaf school; required when scope_kind is SCHOOL
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Exact catalogued operation ids
  @BuiltValueField(wireName: r'operations')
  BuiltList<String> get operations;

  /// Allowed purposes; empty means any not forbidden
  @BuiltValueField(wireName: r'purposes')
  BuiltList<String>? get purposes;

  /// Purposes this grant forbids
  @BuiltValueField(wireName: r'forbidden_purposes')
  BuiltList<String>? get forbiddenPurposes;

  @BuiltValueField(wireName: r'mfa_condition')
  PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum get mfaCondition;
  // enum mfaConditionEnum {  NONE,  REQUIRED,  };

  /// Whether the holder may pass these operations on
  @BuiltValueField(wireName: r'delegable')
  bool? get delegable;

  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  /// authority_stamp from the delegable read; a changed grantor is refused as stale
  @BuiltValueField(wireName: r'grantor_authority_stamp')
  String get grantorAuthorityStamp;

  PrincipalCapabilitiesIssueGrantDto._();

  factory PrincipalCapabilitiesIssueGrantDto([
    void updates(PrincipalCapabilitiesIssueGrantDtoBuilder b),
  ]) = _$PrincipalCapabilitiesIssueGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesIssueGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesIssueGrantDto> get serializer =>
      _$PrincipalCapabilitiesIssueGrantDtoSerializer();
}

class _$PrincipalCapabilitiesIssueGrantDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesIssueGrantDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesIssueGrantDto,
    _$PrincipalCapabilitiesIssueGrantDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesIssueGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesIssueGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'scope_kind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType: const FullType(
        PrincipalCapabilitiesIssueGrantDtoScopeKindEnum,
      ),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.purposes != null) {
      yield r'purposes';
      yield serializers.serialize(
        object.purposes,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.forbiddenPurposes != null) {
      yield r'forbidden_purposes';
      yield serializers.serialize(
        object.forbiddenPurposes,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'mfa_condition';
    yield serializers.serialize(
      object.mfaCondition,
      specifiedType: const FullType(
        PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum,
      ),
    );
    if (object.delegable != null) {
      yield r'delegable';
      yield serializers.serialize(
        object.delegable,
        specifiedType: const FullType(bool),
      );
    }
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'grantor_authority_stamp';
    yield serializers.serialize(
      object.grantorAuthorityStamp,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesIssueGrantDto object, {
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
    required PrincipalCapabilitiesIssueGrantDtoBuilder result,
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
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'scope_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalCapabilitiesIssueGrantDtoScopeKindEnum,
                    ),
                  )
                  as PrincipalCapabilitiesIssueGrantDtoScopeKindEnum;
          result.scopeKind = valueDes;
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
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operations.replace(valueDes);
          break;
        case r'purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.purposes.replace(valueDes);
          break;
        case r'forbidden_purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.forbiddenPurposes.replace(valueDes);
          break;
        case r'mfa_condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum,
                    ),
                  )
                  as PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum;
          result.mfaCondition = valueDes;
          break;
        case r'delegable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.delegable = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'grantor_authority_stamp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantorAuthorityStamp = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesIssueGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesIssueGrantDtoBuilder();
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

class PrincipalCapabilitiesIssueGrantDtoScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL')
  static const PrincipalCapabilitiesIssueGrantDtoScopeKindEnum SCHOOL =
      _$principalCapabilitiesIssueGrantDtoScopeKindEnum_SCHOOL;
  @BuiltValueEnumConst(wireName: r'TENANT')
  static const PrincipalCapabilitiesIssueGrantDtoScopeKindEnum TENANT =
      _$principalCapabilitiesIssueGrantDtoScopeKindEnum_TENANT;

  static Serializer<PrincipalCapabilitiesIssueGrantDtoScopeKindEnum>
  get serializer => _$principalCapabilitiesIssueGrantDtoScopeKindEnumSerializer;

  const PrincipalCapabilitiesIssueGrantDtoScopeKindEnum._(String name)
    : super(name);

  static BuiltSet<PrincipalCapabilitiesIssueGrantDtoScopeKindEnum> get values =>
      _$principalCapabilitiesIssueGrantDtoScopeKindEnumValues;
  static PrincipalCapabilitiesIssueGrantDtoScopeKindEnum valueOf(String name) =>
      _$principalCapabilitiesIssueGrantDtoScopeKindEnumValueOf(name);
}

class PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum NONE =
      _$principalCapabilitiesIssueGrantDtoMfaConditionEnum_NONE;
  @BuiltValueEnumConst(wireName: r'REQUIRED')
  static const PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum REQUIRED =
      _$principalCapabilitiesIssueGrantDtoMfaConditionEnum_REQUIRED;

  static Serializer<PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum>
  get serializer =>
      _$principalCapabilitiesIssueGrantDtoMfaConditionEnumSerializer;

  const PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum._(String name)
    : super(name);

  static BuiltSet<PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum>
  get values => _$principalCapabilitiesIssueGrantDtoMfaConditionEnumValues;
  static PrincipalCapabilitiesIssueGrantDtoMfaConditionEnum valueOf(
    String name,
  ) => _$principalCapabilitiesIssueGrantDtoMfaConditionEnumValueOf(name);
}
