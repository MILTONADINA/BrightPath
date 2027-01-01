//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/issued_purchase_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'purchase_decision_result_dto.g.dart';

/// PurchaseDecisionResultDto
///
/// Properties:
/// * [requestId]
/// * [order]
@BuiltValue()
abstract class PurchaseDecisionResultDto
    implements
        Built<PurchaseDecisionResultDto, PurchaseDecisionResultDtoBuilder> {
  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'order')
  IssuedPurchaseDto? get order;

  PurchaseDecisionResultDto._();

  factory PurchaseDecisionResultDto(
          [void updates(PurchaseDecisionResultDtoBuilder b)]) =
      _$PurchaseDecisionResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PurchaseDecisionResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PurchaseDecisionResultDto> get serializer =>
      _$PurchaseDecisionResultDtoSerializer();
}

class _$PurchaseDecisionResultDtoSerializer
    implements PrimitiveSerializer<PurchaseDecisionResultDto> {
  @override
  final Iterable<Type> types = const [
    PurchaseDecisionResultDto,
    _$PurchaseDecisionResultDto
  ];

  @override
  final String wireName = r'PurchaseDecisionResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PurchaseDecisionResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    if (object.order != null) {
      yield r'order';
      yield serializers.serialize(
        object.order,
        specifiedType: const FullType(IssuedPurchaseDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PurchaseDecisionResultDto object, {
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
    required PurchaseDecisionResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'request_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestId = valueDes;
          break;
        case r'order':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(IssuedPurchaseDto),
          ) as IssuedPurchaseDto;
          result.order.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PurchaseDecisionResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PurchaseDecisionResultDtoBuilder();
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
