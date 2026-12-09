//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_linkage_dto.g.dart';

/// EmploymentRelationshipsLinkageDto
///
/// Properties:
/// * [intentId]
/// * [kind]
/// * [scopeKind]
/// * [organizationId] - School that verified the link
/// * [leftRef]
/// * [rightRef]
/// * [proofRef] - Opaque proof reference
/// * [verifiedBy] - Verifier; must differ from the requester
@BuiltValue()
abstract class EmploymentRelationshipsLinkageDto
    implements
        Built<
          EmploymentRelationshipsLinkageDto,
          EmploymentRelationshipsLinkageDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  EmploymentRelationshipsLinkageDtoKindEnum get kind;
  // enum kindEnum {  person_account,  person_employment,  employment_payee,  };

  @BuiltValueField(wireName: r'scope_kind')
  EmploymentRelationshipsLinkageDtoScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  LEAF,  TENANT,  };

  /// School that verified the link
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'left_ref')
  String get leftRef;

  @BuiltValueField(wireName: r'right_ref')
  String get rightRef;

  /// Opaque proof reference
  @BuiltValueField(wireName: r'proof_ref')
  String get proofRef;

  /// Verifier; must differ from the requester
  @BuiltValueField(wireName: r'verified_by')
  String get verifiedBy;

  EmploymentRelationshipsLinkageDto._();

  factory EmploymentRelationshipsLinkageDto([
    void updates(EmploymentRelationshipsLinkageDtoBuilder b),
  ]) = _$EmploymentRelationshipsLinkageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsLinkageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsLinkageDto> get serializer =>
      _$EmploymentRelationshipsLinkageDtoSerializer();
}

class _$EmploymentRelationshipsLinkageDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsLinkageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsLinkageDto,
    _$EmploymentRelationshipsLinkageDto,
  ];

  @override
  final String wireName = r'EmploymentRelationshipsLinkageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsLinkageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(EmploymentRelationshipsLinkageDtoKindEnum),
    );
    yield r'scope_kind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType: const FullType(
        EmploymentRelationshipsLinkageDtoScopeKindEnum,
      ),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'left_ref';
    yield serializers.serialize(
      object.leftRef,
      specifiedType: const FullType(String),
    );
    yield r'right_ref';
    yield serializers.serialize(
      object.rightRef,
      specifiedType: const FullType(String),
    );
    yield r'proof_ref';
    yield serializers.serialize(
      object.proofRef,
      specifiedType: const FullType(String),
    );
    yield r'verified_by';
    yield serializers.serialize(
      object.verifiedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsLinkageDto object, {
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
    required EmploymentRelationshipsLinkageDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRelationshipsLinkageDtoKindEnum,
                    ),
                  )
                  as EmploymentRelationshipsLinkageDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'scope_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRelationshipsLinkageDtoScopeKindEnum,
                    ),
                  )
                  as EmploymentRelationshipsLinkageDtoScopeKindEnum;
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
        case r'left_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leftRef = valueDes;
          break;
        case r'right_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rightRef = valueDes;
          break;
        case r'proof_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proofRef = valueDes;
          break;
        case r'verified_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.verifiedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsLinkageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsLinkageDtoBuilder();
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

class EmploymentRelationshipsLinkageDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'person_account')
  static const EmploymentRelationshipsLinkageDtoKindEnum personAccount =
      _$employmentRelationshipsLinkageDtoKindEnum_personAccount;
  @BuiltValueEnumConst(wireName: r'person_employment')
  static const EmploymentRelationshipsLinkageDtoKindEnum personEmployment =
      _$employmentRelationshipsLinkageDtoKindEnum_personEmployment;
  @BuiltValueEnumConst(wireName: r'employment_payee')
  static const EmploymentRelationshipsLinkageDtoKindEnum employmentPayee =
      _$employmentRelationshipsLinkageDtoKindEnum_employmentPayee;

  static Serializer<EmploymentRelationshipsLinkageDtoKindEnum> get serializer =>
      _$employmentRelationshipsLinkageDtoKindEnumSerializer;

  const EmploymentRelationshipsLinkageDtoKindEnum._(String name) : super(name);

  static BuiltSet<EmploymentRelationshipsLinkageDtoKindEnum> get values =>
      _$employmentRelationshipsLinkageDtoKindEnumValues;
  static EmploymentRelationshipsLinkageDtoKindEnum valueOf(String name) =>
      _$employmentRelationshipsLinkageDtoKindEnumValueOf(name);
}

class EmploymentRelationshipsLinkageDtoScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LEAF')
  static const EmploymentRelationshipsLinkageDtoScopeKindEnum LEAF =
      _$employmentRelationshipsLinkageDtoScopeKindEnum_LEAF;
  @BuiltValueEnumConst(wireName: r'TENANT')
  static const EmploymentRelationshipsLinkageDtoScopeKindEnum TENANT =
      _$employmentRelationshipsLinkageDtoScopeKindEnum_TENANT;

  static Serializer<EmploymentRelationshipsLinkageDtoScopeKindEnum>
  get serializer => _$employmentRelationshipsLinkageDtoScopeKindEnumSerializer;

  const EmploymentRelationshipsLinkageDtoScopeKindEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentRelationshipsLinkageDtoScopeKindEnum> get values =>
      _$employmentRelationshipsLinkageDtoScopeKindEnumValues;
  static EmploymentRelationshipsLinkageDtoScopeKindEnum valueOf(String name) =>
      _$employmentRelationshipsLinkageDtoScopeKindEnumValueOf(name);
}
