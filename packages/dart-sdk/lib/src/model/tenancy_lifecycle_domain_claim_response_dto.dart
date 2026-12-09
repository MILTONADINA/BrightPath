//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_domain_claim_response_dto.g.dart';

/// TenancyLifecycleDomainClaimResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [domain]
/// * [state]
/// * [challengeRef]
/// * [challengeExpiresAt]
/// * [verifiedAt]
/// * [removedAt]
/// * [version]
@BuiltValue()
abstract class TenancyLifecycleDomainClaimResponseDto
    implements
        Built<
          TenancyLifecycleDomainClaimResponseDto,
          TenancyLifecycleDomainClaimResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'domain')
  String get domain;

  @BuiltValueField(wireName: r'state')
  TenancyLifecycleDomainClaimResponseDtoStateEnum get state;
  // enum stateEnum {  pending,  verified,  removed,  };

  @BuiltValueField(wireName: r'challenge_ref')
  String? get challengeRef;

  @BuiltValueField(wireName: r'challenge_expires_at')
  DateTime? get challengeExpiresAt;

  @BuiltValueField(wireName: r'verified_at')
  DateTime? get verifiedAt;

  @BuiltValueField(wireName: r'removed_at')
  DateTime? get removedAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  TenancyLifecycleDomainClaimResponseDto._();

  factory TenancyLifecycleDomainClaimResponseDto([
    void updates(TenancyLifecycleDomainClaimResponseDtoBuilder b),
  ]) = _$TenancyLifecycleDomainClaimResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleDomainClaimResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleDomainClaimResponseDto> get serializer =>
      _$TenancyLifecycleDomainClaimResponseDtoSerializer();
}

class _$TenancyLifecycleDomainClaimResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleDomainClaimResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleDomainClaimResponseDto,
    _$TenancyLifecycleDomainClaimResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleDomainClaimResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleDomainClaimResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'domain';
    yield serializers.serialize(
      object.domain,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TenancyLifecycleDomainClaimResponseDtoStateEnum,
      ),
    );
    yield r'challenge_ref';
    yield object.challengeRef == null
        ? null
        : serializers.serialize(
            object.challengeRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'challenge_expires_at';
    yield object.challengeExpiresAt == null
        ? null
        : serializers.serialize(
            object.challengeExpiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'verified_at';
    yield object.verifiedAt == null
        ? null
        : serializers.serialize(
            object.verifiedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'removed_at';
    yield object.removedAt == null
        ? null
        : serializers.serialize(
            object.removedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleDomainClaimResponseDto object, {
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
    required TenancyLifecycleDomainClaimResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'domain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.domain = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleDomainClaimResponseDtoStateEnum,
                    ),
                  )
                  as TenancyLifecycleDomainClaimResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'challenge_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.challengeRef = valueDes;
          break;
        case r'challenge_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.challengeExpiresAt = valueDes;
          break;
        case r'verified_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.verifiedAt = valueDes;
          break;
        case r'removed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.removedAt = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleDomainClaimResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleDomainClaimResponseDtoBuilder();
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

class TenancyLifecycleDomainClaimResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const TenancyLifecycleDomainClaimResponseDtoStateEnum pending =
      _$tenancyLifecycleDomainClaimResponseDtoStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'verified')
  static const TenancyLifecycleDomainClaimResponseDtoStateEnum verified =
      _$tenancyLifecycleDomainClaimResponseDtoStateEnum_verified;
  @BuiltValueEnumConst(wireName: r'removed')
  static const TenancyLifecycleDomainClaimResponseDtoStateEnum removed =
      _$tenancyLifecycleDomainClaimResponseDtoStateEnum_removed;

  static Serializer<TenancyLifecycleDomainClaimResponseDtoStateEnum>
  get serializer => _$tenancyLifecycleDomainClaimResponseDtoStateEnumSerializer;

  const TenancyLifecycleDomainClaimResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleDomainClaimResponseDtoStateEnum> get values =>
      _$tenancyLifecycleDomainClaimResponseDtoStateEnumValues;
  static TenancyLifecycleDomainClaimResponseDtoStateEnum valueOf(String name) =>
      _$tenancyLifecycleDomainClaimResponseDtoStateEnumValueOf(name);
}
