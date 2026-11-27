//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_obligation_outcome_counts_dto.g.dart';

/// FinanceObligationOutcomeCountsDto
///
/// Properties:
/// * [pending]
/// * [issued]
/// * [refused]
@BuiltValue()
abstract class FinanceObligationOutcomeCountsDto
    implements
        Built<
          FinanceObligationOutcomeCountsDto,
          FinanceObligationOutcomeCountsDtoBuilder
        > {
  @BuiltValueField(wireName: r'pending')
  num get pending;

  @BuiltValueField(wireName: r'issued')
  num get issued;

  @BuiltValueField(wireName: r'refused')
  num get refused;

  FinanceObligationOutcomeCountsDto._();

  factory FinanceObligationOutcomeCountsDto([
    void updates(FinanceObligationOutcomeCountsDtoBuilder b),
  ]) = _$FinanceObligationOutcomeCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceObligationOutcomeCountsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceObligationOutcomeCountsDto> get serializer =>
      _$FinanceObligationOutcomeCountsDtoSerializer();
}

class _$FinanceObligationOutcomeCountsDtoSerializer
    implements PrimitiveSerializer<FinanceObligationOutcomeCountsDto> {
  @override
  final Iterable<Type> types = const [
    FinanceObligationOutcomeCountsDto,
    _$FinanceObligationOutcomeCountsDto,
  ];

  @override
  final String wireName = r'FinanceObligationOutcomeCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceObligationOutcomeCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pending';
    yield serializers.serialize(
      object.pending,
      specifiedType: const FullType(num),
    );
    yield r'issued';
    yield serializers.serialize(
      object.issued,
      specifiedType: const FullType(num),
    );
    yield r'refused';
    yield serializers.serialize(
      object.refused,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceObligationOutcomeCountsDto object, {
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
    required FinanceObligationOutcomeCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pending':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.pending = valueDes;
          break;
        case r'issued':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.issued = valueDes;
          break;
        case r'refused':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.refused = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceObligationOutcomeCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceObligationOutcomeCountsDtoBuilder();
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
