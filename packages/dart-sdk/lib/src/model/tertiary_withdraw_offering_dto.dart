//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_withdraw_offering_dto.g.dart';

/// TertiaryWithdrawOfferingDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
@BuiltValue()
abstract class TertiaryWithdrawOfferingDto
    implements
        Built<TertiaryWithdrawOfferingDto, TertiaryWithdrawOfferingDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TertiaryWithdrawOfferingDto._();

  factory TertiaryWithdrawOfferingDto([
    void updates(TertiaryWithdrawOfferingDtoBuilder b),
  ]) = _$TertiaryWithdrawOfferingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWithdrawOfferingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWithdrawOfferingDto> get serializer =>
      _$TertiaryWithdrawOfferingDtoSerializer();
}

class _$TertiaryWithdrawOfferingDtoSerializer
    implements PrimitiveSerializer<TertiaryWithdrawOfferingDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryWithdrawOfferingDto,
    _$TertiaryWithdrawOfferingDto,
  ];

  @override
  final String wireName = r'TertiaryWithdrawOfferingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWithdrawOfferingDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWithdrawOfferingDto object, {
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
    required TertiaryWithdrawOfferingDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWithdrawOfferingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWithdrawOfferingDtoBuilder();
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
