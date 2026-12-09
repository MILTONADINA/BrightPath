//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_transcript_fee_dto.g.dart';

/// RecordTranscriptFeeDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [amount] - Exact non-negative decimal string within the currency minor unit
/// * [currency] - ISO 4217 alphabetic currency code
/// * [minorUnitExponent] - Minor-unit decimal places from the approved schedule
/// * [scheduleVersion] - Approved fee schedule version; must exceed the superseded version
@BuiltValue()
abstract class RecordTranscriptFeeDto
    implements Built<RecordTranscriptFeeDto, RecordTranscriptFeeDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact non-negative decimal string within the currency minor unit
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// ISO 4217 alphabetic currency code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Minor-unit decimal places from the approved schedule
  @BuiltValueField(wireName: r'minor_unit_exponent')
  num get minorUnitExponent;

  /// Approved fee schedule version; must exceed the superseded version
  @BuiltValueField(wireName: r'schedule_version')
  num get scheduleVersion;

  RecordTranscriptFeeDto._();

  factory RecordTranscriptFeeDto([
    void updates(RecordTranscriptFeeDtoBuilder b),
  ]) = _$RecordTranscriptFeeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordTranscriptFeeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordTranscriptFeeDto> get serializer =>
      _$RecordTranscriptFeeDtoSerializer();
}

class _$RecordTranscriptFeeDtoSerializer
    implements PrimitiveSerializer<RecordTranscriptFeeDto> {
  @override
  final Iterable<Type> types = const [
    RecordTranscriptFeeDto,
    _$RecordTranscriptFeeDto,
  ];

  @override
  final String wireName = r'RecordTranscriptFeeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordTranscriptFeeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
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
    yield r'minor_unit_exponent';
    yield serializers.serialize(
      object.minorUnitExponent,
      specifiedType: const FullType(num),
    );
    yield r'schedule_version';
    yield serializers.serialize(
      object.scheduleVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordTranscriptFeeDto object, {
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
    required RecordTranscriptFeeDtoBuilder result,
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
        case r'minor_unit_exponent':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minorUnitExponent = valueDes;
          break;
        case r'schedule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.scheduleVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordTranscriptFeeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordTranscriptFeeDtoBuilder();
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
