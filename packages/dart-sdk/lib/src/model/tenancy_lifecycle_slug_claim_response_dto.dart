//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_slug_claim_response_dto.g.dart';

/// TenancyLifecycleSlugClaimResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [slug]
/// * [state]
/// * [expiresAt]
/// * [confirmedAt]
/// * [releasedAt]
/// * [version]
@BuiltValue()
abstract class TenancyLifecycleSlugClaimResponseDto
    implements
        Built<
          TenancyLifecycleSlugClaimResponseDto,
          TenancyLifecycleSlugClaimResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'slug')
  String get slug;

  @BuiltValueField(wireName: r'state')
  TenancyLifecycleSlugClaimResponseDtoStateEnum get state;
  // enum stateEnum {  reserved,  confirmed,  released,  expired,  };

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'confirmed_at')
  DateTime? get confirmedAt;

  @BuiltValueField(wireName: r'released_at')
  DateTime? get releasedAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  TenancyLifecycleSlugClaimResponseDto._();

  factory TenancyLifecycleSlugClaimResponseDto([
    void updates(TenancyLifecycleSlugClaimResponseDtoBuilder b),
  ]) = _$TenancyLifecycleSlugClaimResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSlugClaimResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSlugClaimResponseDto> get serializer =>
      _$TenancyLifecycleSlugClaimResponseDtoSerializer();
}

class _$TenancyLifecycleSlugClaimResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSlugClaimResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSlugClaimResponseDto,
    _$TenancyLifecycleSlugClaimResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSlugClaimResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSlugClaimResponseDto object, {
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
    yield r'slug';
    yield serializers.serialize(
      object.slug,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TenancyLifecycleSlugClaimResponseDtoStateEnum,
      ),
    );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'confirmed_at';
    yield object.confirmedAt == null
        ? null
        : serializers.serialize(
            object.confirmedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'released_at';
    yield object.releasedAt == null
        ? null
        : serializers.serialize(
            object.releasedAt,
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
    TenancyLifecycleSlugClaimResponseDto object, {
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
    required TenancyLifecycleSlugClaimResponseDtoBuilder result,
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
        case r'slug':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.slug = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleSlugClaimResponseDtoStateEnum,
                    ),
                  )
                  as TenancyLifecycleSlugClaimResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'confirmed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.confirmedAt = valueDes;
          break;
        case r'released_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.releasedAt = valueDes;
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
  TenancyLifecycleSlugClaimResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSlugClaimResponseDtoBuilder();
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

class TenancyLifecycleSlugClaimResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reserved')
  static const TenancyLifecycleSlugClaimResponseDtoStateEnum reserved =
      _$tenancyLifecycleSlugClaimResponseDtoStateEnum_reserved;
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const TenancyLifecycleSlugClaimResponseDtoStateEnum confirmed =
      _$tenancyLifecycleSlugClaimResponseDtoStateEnum_confirmed;
  @BuiltValueEnumConst(wireName: r'released')
  static const TenancyLifecycleSlugClaimResponseDtoStateEnum released =
      _$tenancyLifecycleSlugClaimResponseDtoStateEnum_released;
  @BuiltValueEnumConst(wireName: r'expired')
  static const TenancyLifecycleSlugClaimResponseDtoStateEnum expired =
      _$tenancyLifecycleSlugClaimResponseDtoStateEnum_expired;

  static Serializer<TenancyLifecycleSlugClaimResponseDtoStateEnum>
  get serializer => _$tenancyLifecycleSlugClaimResponseDtoStateEnumSerializer;

  const TenancyLifecycleSlugClaimResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleSlugClaimResponseDtoStateEnum> get values =>
      _$tenancyLifecycleSlugClaimResponseDtoStateEnumValues;
  static TenancyLifecycleSlugClaimResponseDtoStateEnum valueOf(String name) =>
      _$tenancyLifecycleSlugClaimResponseDtoStateEnumValueOf(name);
}
