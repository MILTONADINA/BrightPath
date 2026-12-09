//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_adjustment_dto.g.dart';

/// PayrollAdjustmentDto
///
/// Properties:
/// * [amount] - Exact decimal string
/// * [currency]
/// * [id]
@BuiltValue()
abstract class PayrollAdjustmentDto
    implements Built<PayrollAdjustmentDto, PayrollAdjustmentDtoBuilder> {
  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'id')
  String get id;

  PayrollAdjustmentDto._();

  factory PayrollAdjustmentDto([void updates(PayrollAdjustmentDtoBuilder b)]) =
      _$PayrollAdjustmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollAdjustmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollAdjustmentDto> get serializer =>
      _$PayrollAdjustmentDtoSerializer();
}

class _$PayrollAdjustmentDtoSerializer
    implements PrimitiveSerializer<PayrollAdjustmentDto> {
  @override
  final Iterable<Type> types = const [
    PayrollAdjustmentDto,
    _$PayrollAdjustmentDto,
  ];

  @override
  final String wireName = r'PayrollAdjustmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollAdjustmentDto object, {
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
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollAdjustmentDto object, {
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
    required PayrollAdjustmentDtoBuilder result,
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
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollAdjustmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollAdjustmentDtoBuilder();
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
