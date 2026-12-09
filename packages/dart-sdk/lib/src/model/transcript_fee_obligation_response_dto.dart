//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_fee_obligation_response_dto.g.dart';

/// TranscriptFeeObligationResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [requestId]
/// * [intentId]
/// * [amount] - Exact decimal string
/// * [currency]
/// * [minorUnitExponent]
/// * [scheduleVersion]
/// * [recordedBy]
/// * [recordedAt]
@BuiltValue()
abstract class TranscriptFeeObligationResponseDto
    implements
        Built<
          TranscriptFeeObligationResponseDto,
          TranscriptFeeObligationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'minor_unit_exponent')
  num get minorUnitExponent;

  @BuiltValueField(wireName: r'schedule_version')
  num get scheduleVersion;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  TranscriptFeeObligationResponseDto._();

  factory TranscriptFeeObligationResponseDto([
    void updates(TranscriptFeeObligationResponseDtoBuilder b),
  ]) = _$TranscriptFeeObligationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptFeeObligationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptFeeObligationResponseDto> get serializer =>
      _$TranscriptFeeObligationResponseDtoSerializer();
}

class _$TranscriptFeeObligationResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptFeeObligationResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptFeeObligationResponseDto,
    _$TranscriptFeeObligationResponseDto,
  ];

  @override
  final String wireName = r'TranscriptFeeObligationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptFeeObligationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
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
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptFeeObligationResponseDto object, {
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
    required TranscriptFeeObligationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
          break;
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
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptFeeObligationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptFeeObligationResponseDtoBuilder();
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
