//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_currency_total_dto.g.dart';

/// StaffPayrollCurrencyTotalDto
///
/// Properties:
/// * [currency]
/// * [instructed] - Exact decimal string
/// * [accepted] - Exact decimal string
/// * [settled] - Exact decimal string
@BuiltValue()
abstract class StaffPayrollCurrencyTotalDto
    implements
        Built<
          StaffPayrollCurrencyTotalDto,
          StaffPayrollCurrencyTotalDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal string
  @BuiltValueField(wireName: r'instructed')
  String get instructed;

  /// Exact decimal string
  @BuiltValueField(wireName: r'accepted')
  String get accepted;

  /// Exact decimal string
  @BuiltValueField(wireName: r'settled')
  String get settled;

  StaffPayrollCurrencyTotalDto._();

  factory StaffPayrollCurrencyTotalDto([
    void updates(StaffPayrollCurrencyTotalDtoBuilder b),
  ]) = _$StaffPayrollCurrencyTotalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollCurrencyTotalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollCurrencyTotalDto> get serializer =>
      _$StaffPayrollCurrencyTotalDtoSerializer();
}

class _$StaffPayrollCurrencyTotalDtoSerializer
    implements PrimitiveSerializer<StaffPayrollCurrencyTotalDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollCurrencyTotalDto,
    _$StaffPayrollCurrencyTotalDto,
  ];

  @override
  final String wireName = r'StaffPayrollCurrencyTotalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollCurrencyTotalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'instructed';
    yield serializers.serialize(
      object.instructed,
      specifiedType: const FullType(String),
    );
    yield r'accepted';
    yield serializers.serialize(
      object.accepted,
      specifiedType: const FullType(String),
    );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollCurrencyTotalDto object, {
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
    required StaffPayrollCurrencyTotalDtoBuilder result,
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
        case r'instructed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructed = valueDes;
          break;
        case r'accepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accepted = valueDes;
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollCurrencyTotalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollCurrencyTotalDtoBuilder();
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
