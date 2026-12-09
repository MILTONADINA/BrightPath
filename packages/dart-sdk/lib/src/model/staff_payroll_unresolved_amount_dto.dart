//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_unresolved_amount_dto.g.dart';

/// StaffPayrollUnresolvedAmountDto
///
/// Properties:
/// * [currency]
/// * [amount] - Exact decimal string
@BuiltValue()
abstract class StaffPayrollUnresolvedAmountDto
    implements
        Built<
          StaffPayrollUnresolvedAmountDto,
          StaffPayrollUnresolvedAmountDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  StaffPayrollUnresolvedAmountDto._();

  factory StaffPayrollUnresolvedAmountDto([
    void updates(StaffPayrollUnresolvedAmountDtoBuilder b),
  ]) = _$StaffPayrollUnresolvedAmountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollUnresolvedAmountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollUnresolvedAmountDto> get serializer =>
      _$StaffPayrollUnresolvedAmountDtoSerializer();
}

class _$StaffPayrollUnresolvedAmountDtoSerializer
    implements PrimitiveSerializer<StaffPayrollUnresolvedAmountDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollUnresolvedAmountDto,
    _$StaffPayrollUnresolvedAmountDto,
  ];

  @override
  final String wireName = r'StaffPayrollUnresolvedAmountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollUnresolvedAmountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollUnresolvedAmountDto object, {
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
    required StaffPayrollUnresolvedAmountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollUnresolvedAmountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollUnresolvedAmountDtoBuilder();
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
