//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_diet_limit_dto.g.dart';

/// WithdrawDietLimitDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this withdrawal
@BuiltValue()
abstract class WithdrawDietLimitDto
    implements Built<WithdrawDietLimitDto, WithdrawDietLimitDtoBuilder> {
  /// Client-generated idempotency key for this withdrawal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WithdrawDietLimitDto._();

  factory WithdrawDietLimitDto([void updates(WithdrawDietLimitDtoBuilder b)]) =
      _$WithdrawDietLimitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawDietLimitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawDietLimitDto> get serializer =>
      _$WithdrawDietLimitDtoSerializer();
}

class _$WithdrawDietLimitDtoSerializer
    implements PrimitiveSerializer<WithdrawDietLimitDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawDietLimitDto,
    _$WithdrawDietLimitDto
  ];

  @override
  final String wireName = r'WithdrawDietLimitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawDietLimitDto object, {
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
    WithdrawDietLimitDto object, {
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
    required WithdrawDietLimitDtoBuilder result,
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
  WithdrawDietLimitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawDietLimitDtoBuilder();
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
