//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_sms_budget_dto.g.dart';

/// SetSmsBudgetDto
///
/// Properties:
/// * [intentId] - Idempotency key for this budget version
/// * [maxBytesPerMessage] - Maximum UTF-8 bytes in one SMS message body
/// * [maxSegmentsPerMessage] - Maximum encoded segments in one SMS message
/// * [periodSegmentAllowance] - Segments admitted for the tenant inside this budget period
/// * [periodStart] - Inclusive start of the budget period (ISO 8601 timestamp)
/// * [periodEnd] - Exclusive end of the budget period (ISO 8601 timestamp)
@BuiltValue()
abstract class SetSmsBudgetDto
    implements Built<SetSmsBudgetDto, SetSmsBudgetDtoBuilder> {
  /// Idempotency key for this budget version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Maximum UTF-8 bytes in one SMS message body
  @BuiltValueField(wireName: r'max_bytes_per_message')
  num get maxBytesPerMessage;

  /// Maximum encoded segments in one SMS message
  @BuiltValueField(wireName: r'max_segments_per_message')
  num get maxSegmentsPerMessage;

  /// Segments admitted for the tenant inside this budget period
  @BuiltValueField(wireName: r'period_segment_allowance')
  num get periodSegmentAllowance;

  /// Inclusive start of the budget period (ISO 8601 timestamp)
  @BuiltValueField(wireName: r'period_start')
  DateTime get periodStart;

  /// Exclusive end of the budget period (ISO 8601 timestamp)
  @BuiltValueField(wireName: r'period_end')
  DateTime get periodEnd;

  SetSmsBudgetDto._();

  factory SetSmsBudgetDto([void updates(SetSmsBudgetDtoBuilder b)]) =
      _$SetSmsBudgetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetSmsBudgetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetSmsBudgetDto> get serializer =>
      _$SetSmsBudgetDtoSerializer();
}

class _$SetSmsBudgetDtoSerializer
    implements PrimitiveSerializer<SetSmsBudgetDto> {
  @override
  final Iterable<Type> types = const [SetSmsBudgetDto, _$SetSmsBudgetDto];

  @override
  final String wireName = r'SetSmsBudgetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetSmsBudgetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'max_bytes_per_message';
    yield serializers.serialize(
      object.maxBytesPerMessage,
      specifiedType: const FullType(num),
    );
    yield r'max_segments_per_message';
    yield serializers.serialize(
      object.maxSegmentsPerMessage,
      specifiedType: const FullType(num),
    );
    yield r'period_segment_allowance';
    yield serializers.serialize(
      object.periodSegmentAllowance,
      specifiedType: const FullType(num),
    );
    yield r'period_start';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'period_end';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SetSmsBudgetDto object, {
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
    required SetSmsBudgetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'max_bytes_per_message':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxBytesPerMessage = valueDes;
          break;
        case r'max_segments_per_message':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxSegmentsPerMessage = valueDes;
          break;
        case r'period_segment_allowance':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.periodSegmentAllowance = valueDes;
          break;
        case r'period_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.periodStart = valueDes;
          break;
        case r'period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.periodEnd = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetSmsBudgetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetSmsBudgetDtoBuilder();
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
