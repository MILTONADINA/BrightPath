//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_merchant_binding_approve_dto.g.dart';

/// InstitutionModelMerchantBindingApproveDto
///
/// Properties:
/// * [organizationId] - Leaf school organization (ADR-006); never the group root.
/// * [intentId] - Client intent id; send the same value as Idempotency-Key.
/// * [reviewedDigest] - binding_digest of the exact proposal the approver reviewed.
/// * [ownerVerificationRef] - Evidence the owner was verified; absent answers 422 MERCHANT.OWNER.UNVERIFIED.
/// * [ownerVerified] - The approver attests the owner verification evidence; false or absent answers 422.
@BuiltValue()
abstract class InstitutionModelMerchantBindingApproveDto
    implements
        Built<
          InstitutionModelMerchantBindingApproveDto,
          InstitutionModelMerchantBindingApproveDtoBuilder
        > {
  /// Leaf school organization (ADR-006); never the group root.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id; send the same value as Idempotency-Key.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// binding_digest of the exact proposal the approver reviewed.
  @BuiltValueField(wireName: r'reviewed_digest')
  String get reviewedDigest;

  /// Evidence the owner was verified; absent answers 422 MERCHANT.OWNER.UNVERIFIED.
  @BuiltValueField(wireName: r'owner_verification_ref')
  String? get ownerVerificationRef;

  /// The approver attests the owner verification evidence; false or absent answers 422.
  @BuiltValueField(wireName: r'owner_verified')
  bool? get ownerVerified;

  InstitutionModelMerchantBindingApproveDto._();

  factory InstitutionModelMerchantBindingApproveDto([
    void updates(InstitutionModelMerchantBindingApproveDtoBuilder b),
  ]) = _$InstitutionModelMerchantBindingApproveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelMerchantBindingApproveDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelMerchantBindingApproveDto> get serializer =>
      _$InstitutionModelMerchantBindingApproveDtoSerializer();
}

class _$InstitutionModelMerchantBindingApproveDtoSerializer
    implements PrimitiveSerializer<InstitutionModelMerchantBindingApproveDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelMerchantBindingApproveDto,
    _$InstitutionModelMerchantBindingApproveDto,
  ];

  @override
  final String wireName = r'InstitutionModelMerchantBindingApproveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelMerchantBindingApproveDto object, {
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
    yield r'reviewed_digest';
    yield serializers.serialize(
      object.reviewedDigest,
      specifiedType: const FullType(String),
    );
    if (object.ownerVerificationRef != null) {
      yield r'owner_verification_ref';
      yield serializers.serialize(
        object.ownerVerificationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.ownerVerified != null) {
      yield r'owner_verified';
      yield serializers.serialize(
        object.ownerVerified,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelMerchantBindingApproveDto object, {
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
    required InstitutionModelMerchantBindingApproveDtoBuilder result,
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
        case r'reviewed_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewedDigest = valueDes;
          break;
        case r'owner_verification_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerVerificationRef = valueDes;
          break;
        case r'owner_verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.ownerVerified = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelMerchantBindingApproveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelMerchantBindingApproveDtoBuilder();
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
