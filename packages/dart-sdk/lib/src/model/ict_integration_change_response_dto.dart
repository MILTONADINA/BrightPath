//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_integration_change_response_dto.g.dart';

/// IctIntegrationChangeResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [serviceId]
/// * [providerAccountRef]
/// * [environment]
/// * [configurationRef]
/// * [state]
/// * [proposedBy]
/// * [reviewedBy]
/// * [reviewedProviderAccountRef]
/// * [reviewedEnvironment]
/// * [reviewerEvidenceRef]
/// * [reviewedAt]
/// * [appliedBy]
/// * [appliedAt]
/// * [providerReceiptRef] - Opaque provider receipt; null unless a provider effect is evidenced
/// * [version]
/// * [createdAt]
@BuiltValue()
abstract class IctIntegrationChangeResponseDto
    implements
        Built<
          IctIntegrationChangeResponseDto,
          IctIntegrationChangeResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'service_id')
  String get serviceId;

  @BuiltValueField(wireName: r'provider_account_ref')
  String get providerAccountRef;

  @BuiltValueField(wireName: r'environment')
  String get environment;

  @BuiltValueField(wireName: r'configuration_ref')
  String get configurationRef;

  @BuiltValueField(wireName: r'state')
  IctIntegrationChangeResponseDtoStateEnum get state;
  // enum stateEnum {  proposed,  approved,  rejected,  applied,  };

  @BuiltValueField(wireName: r'proposed_by')
  String get proposedBy;

  @BuiltValueField(wireName: r'reviewed_by')
  String? get reviewedBy;

  @BuiltValueField(wireName: r'reviewed_provider_account_ref')
  String? get reviewedProviderAccountRef;

  @BuiltValueField(wireName: r'reviewed_environment')
  String? get reviewedEnvironment;

  @BuiltValueField(wireName: r'reviewer_evidence_ref')
  String? get reviewerEvidenceRef;

  @BuiltValueField(wireName: r'reviewed_at')
  DateTime? get reviewedAt;

  @BuiltValueField(wireName: r'applied_by')
  String? get appliedBy;

  @BuiltValueField(wireName: r'applied_at')
  DateTime? get appliedAt;

  /// Opaque provider receipt; null unless a provider effect is evidenced
  @BuiltValueField(wireName: r'provider_receipt_ref')
  String? get providerReceiptRef;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  IctIntegrationChangeResponseDto._();

  factory IctIntegrationChangeResponseDto([
    void updates(IctIntegrationChangeResponseDtoBuilder b),
  ]) = _$IctIntegrationChangeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctIntegrationChangeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctIntegrationChangeResponseDto> get serializer =>
      _$IctIntegrationChangeResponseDtoSerializer();
}

class _$IctIntegrationChangeResponseDtoSerializer
    implements PrimitiveSerializer<IctIntegrationChangeResponseDto> {
  @override
  final Iterable<Type> types = const [
    IctIntegrationChangeResponseDto,
    _$IctIntegrationChangeResponseDto,
  ];

  @override
  final String wireName = r'IctIntegrationChangeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctIntegrationChangeResponseDto object, {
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
    yield r'service_id';
    yield serializers.serialize(
      object.serviceId,
      specifiedType: const FullType(String),
    );
    yield r'provider_account_ref';
    yield serializers.serialize(
      object.providerAccountRef,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'configuration_ref';
    yield serializers.serialize(
      object.configurationRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(IctIntegrationChangeResponseDtoStateEnum),
    );
    yield r'proposed_by';
    yield serializers.serialize(
      object.proposedBy,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_by';
    yield object.reviewedBy == null
        ? null
        : serializers.serialize(
            object.reviewedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reviewed_provider_account_ref';
    yield object.reviewedProviderAccountRef == null
        ? null
        : serializers.serialize(
            object.reviewedProviderAccountRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reviewed_environment';
    yield object.reviewedEnvironment == null
        ? null
        : serializers.serialize(
            object.reviewedEnvironment,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reviewer_evidence_ref';
    yield object.reviewerEvidenceRef == null
        ? null
        : serializers.serialize(
            object.reviewerEvidenceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reviewed_at';
    yield object.reviewedAt == null
        ? null
        : serializers.serialize(
            object.reviewedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'applied_by';
    yield object.appliedBy == null
        ? null
        : serializers.serialize(
            object.appliedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'applied_at';
    yield object.appliedAt == null
        ? null
        : serializers.serialize(
            object.appliedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'provider_receipt_ref';
    yield object.providerReceiptRef == null
        ? null
        : serializers.serialize(
            object.providerReceiptRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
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
    IctIntegrationChangeResponseDto object, {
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
    required IctIntegrationChangeResponseDtoBuilder result,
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
        case r'service_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serviceId = valueDes;
          break;
        case r'provider_account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerAccountRef = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'configuration_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.configurationRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IctIntegrationChangeResponseDtoStateEnum,
                    ),
                  )
                  as IctIntegrationChangeResponseDtoStateEnum;
          result.state = valueDes;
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
        case r'reviewed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reviewedBy = valueDes;
          break;
        case r'reviewed_provider_account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reviewedProviderAccountRef = valueDes;
          break;
        case r'reviewed_environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reviewedEnvironment = valueDes;
          break;
        case r'reviewer_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reviewerEvidenceRef = valueDes;
          break;
        case r'reviewed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.reviewedAt = valueDes;
          break;
        case r'applied_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appliedBy = valueDes;
          break;
        case r'applied_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.appliedAt = valueDes;
          break;
        case r'provider_receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.providerReceiptRef = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
  IctIntegrationChangeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctIntegrationChangeResponseDtoBuilder();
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

class IctIntegrationChangeResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proposed')
  static const IctIntegrationChangeResponseDtoStateEnum proposed =
      _$ictIntegrationChangeResponseDtoStateEnum_proposed;
  @BuiltValueEnumConst(wireName: r'approved')
  static const IctIntegrationChangeResponseDtoStateEnum approved =
      _$ictIntegrationChangeResponseDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const IctIntegrationChangeResponseDtoStateEnum rejected =
      _$ictIntegrationChangeResponseDtoStateEnum_rejected;
  @BuiltValueEnumConst(wireName: r'applied')
  static const IctIntegrationChangeResponseDtoStateEnum applied =
      _$ictIntegrationChangeResponseDtoStateEnum_applied;

  static Serializer<IctIntegrationChangeResponseDtoStateEnum> get serializer =>
      _$ictIntegrationChangeResponseDtoStateEnumSerializer;

  const IctIntegrationChangeResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<IctIntegrationChangeResponseDtoStateEnum> get values =>
      _$ictIntegrationChangeResponseDtoStateEnumValues;
  static IctIntegrationChangeResponseDtoStateEnum valueOf(String name) =>
      _$ictIntegrationChangeResponseDtoStateEnumValueOf(name);
}
