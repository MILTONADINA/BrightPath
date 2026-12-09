//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'completion_cost_dto.g.dart';

/// CompletionCostDto
///
/// Properties:
/// * [amount] - Exact decimal, 2 places
/// * [currency] - ISO-4217 currency code
@BuiltValue()
abstract class CompletionCostDto
    implements Built<CompletionCostDto, CompletionCostDtoBuilder> {
  /// Exact decimal, 2 places
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// ISO-4217 currency code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  CompletionCostDto._();

  factory CompletionCostDto([void updates(CompletionCostDtoBuilder b)]) =
      _$CompletionCostDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompletionCostDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompletionCostDto> get serializer =>
      _$CompletionCostDtoSerializer();
}

class _$CompletionCostDtoSerializer
    implements PrimitiveSerializer<CompletionCostDto> {
  @override
  final Iterable<Type> types = const [CompletionCostDto, _$CompletionCostDto];

  @override
  final String wireName = r'CompletionCostDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompletionCostDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CompletionCostDto object, {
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
    required CompletionCostDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CompletionCostDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompletionCostDtoBuilder();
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
