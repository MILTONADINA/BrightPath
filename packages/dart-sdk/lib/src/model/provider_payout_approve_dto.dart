//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_payout_approve_dto.g.dart';

/// ProviderPayoutApproveDto
///
/// Properties:
/// * [intentId] - Durable approval intent id
@BuiltValue()
abstract class ProviderPayoutApproveDto
    implements
        Built<ProviderPayoutApproveDto, ProviderPayoutApproveDtoBuilder> {
  /// Durable approval intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ProviderPayoutApproveDto._();

  factory ProviderPayoutApproveDto([
    void updates(ProviderPayoutApproveDtoBuilder b),
  ]) = _$ProviderPayoutApproveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderPayoutApproveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderPayoutApproveDto> get serializer =>
      _$ProviderPayoutApproveDtoSerializer();
}

class _$ProviderPayoutApproveDtoSerializer
    implements PrimitiveSerializer<ProviderPayoutApproveDto> {
  @override
  final Iterable<Type> types = const [
    ProviderPayoutApproveDto,
    _$ProviderPayoutApproveDto,
  ];

  @override
  final String wireName = r'ProviderPayoutApproveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderPayoutApproveDto object, {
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
    ProviderPayoutApproveDto object, {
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
    required ProviderPayoutApproveDtoBuilder result,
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
  ProviderPayoutApproveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderPayoutApproveDtoBuilder();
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
