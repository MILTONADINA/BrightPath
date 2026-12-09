//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_verify_domain_dto.g.dart';

/// TenancyLifecycleVerifyDomainDto
///
/// Properties:
/// * [challengeRef] - The outstanding challenge reference issued for this claim
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleVerifyDomainDto
    implements
        Built<
          TenancyLifecycleVerifyDomainDto,
          TenancyLifecycleVerifyDomainDtoBuilder
        > {
  /// The outstanding challenge reference issued for this claim
  @BuiltValueField(wireName: r'challenge_ref')
  String get challengeRef;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleVerifyDomainDto._();

  factory TenancyLifecycleVerifyDomainDto([
    void updates(TenancyLifecycleVerifyDomainDtoBuilder b),
  ]) = _$TenancyLifecycleVerifyDomainDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleVerifyDomainDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleVerifyDomainDto> get serializer =>
      _$TenancyLifecycleVerifyDomainDtoSerializer();
}

class _$TenancyLifecycleVerifyDomainDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleVerifyDomainDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleVerifyDomainDto,
    _$TenancyLifecycleVerifyDomainDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleVerifyDomainDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleVerifyDomainDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'challenge_ref';
    yield serializers.serialize(
      object.challengeRef,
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
    TenancyLifecycleVerifyDomainDto object, {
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
    required TenancyLifecycleVerifyDomainDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'challenge_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.challengeRef = valueDes;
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
  TenancyLifecycleVerifyDomainDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleVerifyDomainDtoBuilder();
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
