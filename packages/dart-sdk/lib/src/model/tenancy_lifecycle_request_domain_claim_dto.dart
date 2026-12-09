//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_request_domain_claim_dto.g.dart';

/// TenancyLifecycleRequestDomainClaimDto
///
/// Properties:
/// * [domain]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleRequestDomainClaimDto
    implements
        Built<
          TenancyLifecycleRequestDomainClaimDto,
          TenancyLifecycleRequestDomainClaimDtoBuilder
        > {
  @BuiltValueField(wireName: r'domain')
  String get domain;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleRequestDomainClaimDto._();

  factory TenancyLifecycleRequestDomainClaimDto([
    void updates(TenancyLifecycleRequestDomainClaimDtoBuilder b),
  ]) = _$TenancyLifecycleRequestDomainClaimDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleRequestDomainClaimDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleRequestDomainClaimDto> get serializer =>
      _$TenancyLifecycleRequestDomainClaimDtoSerializer();
}

class _$TenancyLifecycleRequestDomainClaimDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleRequestDomainClaimDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleRequestDomainClaimDto,
    _$TenancyLifecycleRequestDomainClaimDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleRequestDomainClaimDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleRequestDomainClaimDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'domain';
    yield serializers.serialize(
      object.domain,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleRequestDomainClaimDto object, {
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
    required TenancyLifecycleRequestDomainClaimDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'domain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.domain = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleRequestDomainClaimDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleRequestDomainClaimDtoBuilder();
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
