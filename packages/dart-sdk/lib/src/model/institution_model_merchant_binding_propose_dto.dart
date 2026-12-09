//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_merchant_binding_propose_dto.g.dart';

/// InstitutionModelMerchantBindingProposeDto
///
/// Properties:
/// * [organizationId] - Leaf school organization (ADR-006); never the group root.
/// * [intentId] - Client intent id; send the same value as Idempotency-Key.
/// * [providerOperationId] - An admitted provider operation id.
/// * [environment]
/// * [merchantOwnerRef] - Merchant owner reference (not a credential).
/// * [merchantAccountRef] - Merchant account reference (not a credential).
@BuiltValue()
abstract class InstitutionModelMerchantBindingProposeDto
    implements
        Built<
          InstitutionModelMerchantBindingProposeDto,
          InstitutionModelMerchantBindingProposeDtoBuilder
        > {
  /// Leaf school organization (ADR-006); never the group root.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id; send the same value as Idempotency-Key.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// An admitted provider operation id.
  @BuiltValueField(wireName: r'provider_operation_id')
  String get providerOperationId;

  @BuiltValueField(wireName: r'environment')
  InstitutionModelMerchantBindingProposeDtoEnvironmentEnum get environment;
  // enum environmentEnum {  sandbox,  production,  };

  /// Merchant owner reference (not a credential).
  @BuiltValueField(wireName: r'merchant_owner_ref')
  String get merchantOwnerRef;

  /// Merchant account reference (not a credential).
  @BuiltValueField(wireName: r'merchant_account_ref')
  String get merchantAccountRef;

  InstitutionModelMerchantBindingProposeDto._();

  factory InstitutionModelMerchantBindingProposeDto([
    void updates(InstitutionModelMerchantBindingProposeDtoBuilder b),
  ]) = _$InstitutionModelMerchantBindingProposeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelMerchantBindingProposeDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelMerchantBindingProposeDto> get serializer =>
      _$InstitutionModelMerchantBindingProposeDtoSerializer();
}

class _$InstitutionModelMerchantBindingProposeDtoSerializer
    implements PrimitiveSerializer<InstitutionModelMerchantBindingProposeDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelMerchantBindingProposeDto,
    _$InstitutionModelMerchantBindingProposeDto,
  ];

  @override
  final String wireName = r'InstitutionModelMerchantBindingProposeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelMerchantBindingProposeDto object, {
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
    yield r'provider_operation_id';
    yield serializers.serialize(
      object.providerOperationId,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(
        InstitutionModelMerchantBindingProposeDtoEnvironmentEnum,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelMerchantBindingProposeDto object, {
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
    required InstitutionModelMerchantBindingProposeDtoBuilder result,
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
                      InstitutionModelMerchantBindingProposeDtoEnvironmentEnum,
                    ),
                  )
                  as InstitutionModelMerchantBindingProposeDtoEnvironmentEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelMerchantBindingProposeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelMerchantBindingProposeDtoBuilder();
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

class InstitutionModelMerchantBindingProposeDtoEnvironmentEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sandbox')
  static const InstitutionModelMerchantBindingProposeDtoEnvironmentEnum
  sandbox = _$institutionModelMerchantBindingProposeDtoEnvironmentEnum_sandbox;
  @BuiltValueEnumConst(wireName: r'production')
  static const InstitutionModelMerchantBindingProposeDtoEnvironmentEnum
  production =
      _$institutionModelMerchantBindingProposeDtoEnvironmentEnum_production;

  static Serializer<InstitutionModelMerchantBindingProposeDtoEnvironmentEnum>
  get serializer =>
      _$institutionModelMerchantBindingProposeDtoEnvironmentEnumSerializer;

  const InstitutionModelMerchantBindingProposeDtoEnvironmentEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelMerchantBindingProposeDtoEnvironmentEnum>
  get values =>
      _$institutionModelMerchantBindingProposeDtoEnvironmentEnumValues;
  static InstitutionModelMerchantBindingProposeDtoEnvironmentEnum valueOf(
    String name,
  ) => _$institutionModelMerchantBindingProposeDtoEnvironmentEnumValueOf(name);
}
