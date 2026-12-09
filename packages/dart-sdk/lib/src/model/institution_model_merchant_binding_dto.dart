//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_merchant_binding_dto.g.dart';

/// InstitutionModelMerchantBindingDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [providerOperationId]
/// * [environment]
/// * [merchantOwnerRef] - Masked reference.
/// * [merchantAccountRef] - Masked reference.
/// * [state]
/// * [bindingDigest]
/// * [proposedBy]
/// * [approvedBy]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [revokedAt]
/// * [createdAt]
@BuiltValue()
abstract class InstitutionModelMerchantBindingDto
    implements
        Built<
          InstitutionModelMerchantBindingDto,
          InstitutionModelMerchantBindingDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'provider_operation_id')
  String get providerOperationId;

  @BuiltValueField(wireName: r'environment')
  InstitutionModelMerchantBindingDtoEnvironmentEnum get environment;
  // enum environmentEnum {  sandbox,  production,  };

  /// Masked reference.
  @BuiltValueField(wireName: r'merchant_owner_ref')
  String get merchantOwnerRef;

  /// Masked reference.
  @BuiltValueField(wireName: r'merchant_account_ref')
  String get merchantAccountRef;

  @BuiltValueField(wireName: r'state')
  InstitutionModelMerchantBindingDtoStateEnum get state;
  // enum stateEnum {  proposed,  active,  superseded,  revoked,  };

  @BuiltValueField(wireName: r'binding_digest')
  String get bindingDigest;

  @BuiltValueField(wireName: r'proposed_by')
  String get proposedBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  InstitutionModelMerchantBindingDto._();

  factory InstitutionModelMerchantBindingDto([
    void updates(InstitutionModelMerchantBindingDtoBuilder b),
  ]) = _$InstitutionModelMerchantBindingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelMerchantBindingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelMerchantBindingDto> get serializer =>
      _$InstitutionModelMerchantBindingDtoSerializer();
}

class _$InstitutionModelMerchantBindingDtoSerializer
    implements PrimitiveSerializer<InstitutionModelMerchantBindingDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelMerchantBindingDto,
    _$InstitutionModelMerchantBindingDto,
  ];

  @override
  final String wireName = r'InstitutionModelMerchantBindingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelMerchantBindingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'provider_operation_id';
    yield serializers.serialize(
      object.providerOperationId,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(
        InstitutionModelMerchantBindingDtoEnvironmentEnum,
      ),
    );
    yield r'merchant_owner_ref';
    yield serializers.serialize(
      object.merchantOwnerRef,
      specifiedType: const FullType(String),
    );
    yield r'merchant_account_ref';
    yield serializers.serialize(
      object.merchantAccountRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        InstitutionModelMerchantBindingDtoStateEnum,
      ),
    );
    yield r'binding_digest';
    yield serializers.serialize(
      object.bindingDigest,
      specifiedType: const FullType(String),
    );
    yield r'proposed_by';
    yield serializers.serialize(
      object.proposedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effective_from';
    yield object.effectiveFrom == null
        ? null
        : serializers.serialize(
            object.effectiveFrom,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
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
    InstitutionModelMerchantBindingDto object, {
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
    required InstitutionModelMerchantBindingDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'provider_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerOperationId = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelMerchantBindingDtoEnvironmentEnum,
                    ),
                  )
                  as InstitutionModelMerchantBindingDtoEnvironmentEnum;
          result.environment = valueDes;
          break;
        case r'merchant_owner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.merchantOwnerRef = valueDes;
          break;
        case r'merchant_account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.merchantAccountRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelMerchantBindingDtoStateEnum,
                    ),
                  )
                  as InstitutionModelMerchantBindingDtoStateEnum;
          result.state = valueDes;
          break;
        case r'binding_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bindingDigest = valueDes;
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
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'revoked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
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
  InstitutionModelMerchantBindingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelMerchantBindingDtoBuilder();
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

class InstitutionModelMerchantBindingDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sandbox')
  static const InstitutionModelMerchantBindingDtoEnvironmentEnum sandbox =
      _$institutionModelMerchantBindingDtoEnvironmentEnum_sandbox;
  @BuiltValueEnumConst(wireName: r'production')
  static const InstitutionModelMerchantBindingDtoEnvironmentEnum production =
      _$institutionModelMerchantBindingDtoEnvironmentEnum_production;

  static Serializer<InstitutionModelMerchantBindingDtoEnvironmentEnum>
  get serializer =>
      _$institutionModelMerchantBindingDtoEnvironmentEnumSerializer;

  const InstitutionModelMerchantBindingDtoEnvironmentEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelMerchantBindingDtoEnvironmentEnum>
  get values => _$institutionModelMerchantBindingDtoEnvironmentEnumValues;
  static InstitutionModelMerchantBindingDtoEnvironmentEnum valueOf(
    String name,
  ) => _$institutionModelMerchantBindingDtoEnvironmentEnumValueOf(name);
}

class InstitutionModelMerchantBindingDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proposed')
  static const InstitutionModelMerchantBindingDtoStateEnum proposed =
      _$institutionModelMerchantBindingDtoStateEnum_proposed;
  @BuiltValueEnumConst(wireName: r'active')
  static const InstitutionModelMerchantBindingDtoStateEnum active =
      _$institutionModelMerchantBindingDtoStateEnum_active;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const InstitutionModelMerchantBindingDtoStateEnum superseded =
      _$institutionModelMerchantBindingDtoStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const InstitutionModelMerchantBindingDtoStateEnum revoked =
      _$institutionModelMerchantBindingDtoStateEnum_revoked;

  static Serializer<InstitutionModelMerchantBindingDtoStateEnum>
  get serializer => _$institutionModelMerchantBindingDtoStateEnumSerializer;

  const InstitutionModelMerchantBindingDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelMerchantBindingDtoStateEnum> get values =>
      _$institutionModelMerchantBindingDtoStateEnumValues;
  static InstitutionModelMerchantBindingDtoStateEnum valueOf(String name) =>
      _$institutionModelMerchantBindingDtoStateEnumValueOf(name);
}
