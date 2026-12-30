//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_approve_dto.g.dart';

/// PriceListApproveDto
///
/// Properties:
/// * [intentId] - Idempotency key; applied once
@BuiltValue()
abstract class PriceListApproveDto
    implements Built<PriceListApproveDto, PriceListApproveDtoBuilder> {
  /// Idempotency key; applied once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PriceListApproveDto._();

  factory PriceListApproveDto([void updates(PriceListApproveDtoBuilder b)]) =
      _$PriceListApproveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListApproveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListApproveDto> get serializer =>
      _$PriceListApproveDtoSerializer();
}

class _$PriceListApproveDtoSerializer
    implements PrimitiveSerializer<PriceListApproveDto> {
  @override
  final Iterable<Type> types = const [
    PriceListApproveDto,
    _$PriceListApproveDto
  ];

  @override
  final String wireName = r'PriceListApproveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListApproveDto object, {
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
    PriceListApproveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PriceListApproveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  PriceListApproveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListApproveDtoBuilder();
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
