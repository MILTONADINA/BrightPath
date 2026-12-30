//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_billing_proration_dto.g.dart';

/// PlatformBillingProrationDto
///
/// Properties:
/// * [termStartsAt]
/// * [billedDays]
/// * [termDays]
/// * [termAmountMinor] - Whole-term amount in minor units
@BuiltValue()
abstract class PlatformBillingProrationDto
    implements
        Built<PlatformBillingProrationDto, PlatformBillingProrationDtoBuilder> {
  @BuiltValueField(wireName: r'term_starts_at')
  DateTime get termStartsAt;

  @BuiltValueField(wireName: r'billed_days')
  num get billedDays;

  @BuiltValueField(wireName: r'term_days')
  num get termDays;

  /// Whole-term amount in minor units
  @BuiltValueField(wireName: r'term_amount_minor')
  String get termAmountMinor;

  PlatformBillingProrationDto._();

  factory PlatformBillingProrationDto(
          [void updates(PlatformBillingProrationDtoBuilder b)]) =
      _$PlatformBillingProrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformBillingProrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformBillingProrationDto> get serializer =>
      _$PlatformBillingProrationDtoSerializer();
}

class _$PlatformBillingProrationDtoSerializer
    implements PrimitiveSerializer<PlatformBillingProrationDto> {
  @override
  final Iterable<Type> types = const [
    PlatformBillingProrationDto,
    _$PlatformBillingProrationDto
  ];

  @override
  final String wireName = r'PlatformBillingProrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformBillingProrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'term_starts_at';
    yield serializers.serialize(
      object.termStartsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'billed_days';
    yield serializers.serialize(
      object.billedDays,
      specifiedType: const FullType(num),
    );
    yield r'term_days';
    yield serializers.serialize(
      object.termDays,
      specifiedType: const FullType(num),
    );
    yield r'term_amount_minor';
    yield serializers.serialize(
      object.termAmountMinor,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformBillingProrationDto object, {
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
    required PlatformBillingProrationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'term_starts_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.termStartsAt = valueDes;
          break;
        case r'billed_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.billedDays = valueDes;
          break;
        case r'term_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.termDays = valueDes;
          break;
        case r'term_amount_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termAmountMinor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformBillingProrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformBillingProrationDtoBuilder();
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
