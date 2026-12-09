//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sms_budget_response_dto.g.dart';

/// SmsBudgetResponseDto
///
/// Properties:
/// * [version]
/// * [maxBytesPerMessage]
/// * [maxSegmentsPerMessage]
/// * [periodSegmentAllowance]
/// * [periodStart]
/// * [periodEnd]
@BuiltValue()
abstract class SmsBudgetResponseDto
    implements Built<SmsBudgetResponseDto, SmsBudgetResponseDtoBuilder> {
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'max_bytes_per_message')
  num get maxBytesPerMessage;

  @BuiltValueField(wireName: r'max_segments_per_message')
  num get maxSegmentsPerMessage;

  @BuiltValueField(wireName: r'period_segment_allowance')
  num get periodSegmentAllowance;

  @BuiltValueField(wireName: r'period_start')
  DateTime get periodStart;

  @BuiltValueField(wireName: r'period_end')
  DateTime get periodEnd;

  SmsBudgetResponseDto._();

  factory SmsBudgetResponseDto([void updates(SmsBudgetResponseDtoBuilder b)]) =
      _$SmsBudgetResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SmsBudgetResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SmsBudgetResponseDto> get serializer =>
      _$SmsBudgetResponseDtoSerializer();
}

class _$SmsBudgetResponseDtoSerializer
    implements PrimitiveSerializer<SmsBudgetResponseDto> {
  @override
  final Iterable<Type> types = const [
    SmsBudgetResponseDto,
    _$SmsBudgetResponseDto,
  ];

  @override
  final String wireName = r'SmsBudgetResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SmsBudgetResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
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
    SmsBudgetResponseDto object, {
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
    required SmsBudgetResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
  SmsBudgetResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SmsBudgetResponseDtoBuilder();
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
