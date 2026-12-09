//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_mandate_revoke_dto.g.dart';

/// ProviderMandateRevokeDto
///
/// Properties:
/// * [intentId] - Durable revocation intent id (idempotency identity of this revoke request)
@BuiltValue()
abstract class ProviderMandateRevokeDto
    implements
        Built<ProviderMandateRevokeDto, ProviderMandateRevokeDtoBuilder> {
  /// Durable revocation intent id (idempotency identity of this revoke request)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ProviderMandateRevokeDto._();

  factory ProviderMandateRevokeDto([
    void updates(ProviderMandateRevokeDtoBuilder b),
  ]) = _$ProviderMandateRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderMandateRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderMandateRevokeDto> get serializer =>
      _$ProviderMandateRevokeDtoSerializer();
}

class _$ProviderMandateRevokeDtoSerializer
    implements PrimitiveSerializer<ProviderMandateRevokeDto> {
  @override
  final Iterable<Type> types = const [
    ProviderMandateRevokeDto,
    _$ProviderMandateRevokeDto,
  ];

  @override
  final String wireName = r'ProviderMandateRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderMandateRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderMandateRevokeDto object, {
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
    required ProviderMandateRevokeDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderMandateRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderMandateRevokeDtoBuilder();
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
