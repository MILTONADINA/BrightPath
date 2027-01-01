//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'purchase_result_dto.g.dart';

/// PurchaseResultDto
///
/// Properties:
/// * [requestId]
@BuiltValue()
abstract class PurchaseResultDto
    implements Built<PurchaseResultDto, PurchaseResultDtoBuilder> {
  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  PurchaseResultDto._();

  factory PurchaseResultDto([void updates(PurchaseResultDtoBuilder b)]) =
      _$PurchaseResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PurchaseResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PurchaseResultDto> get serializer =>
      _$PurchaseResultDtoSerializer();
}

class _$PurchaseResultDtoSerializer
    implements PrimitiveSerializer<PurchaseResultDto> {
  @override
  final Iterable<Type> types = const [PurchaseResultDto, _$PurchaseResultDto];

  @override
  final String wireName = r'PurchaseResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PurchaseResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PurchaseResultDto object, {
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
    required PurchaseResultDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PurchaseResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PurchaseResultDtoBuilder();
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
