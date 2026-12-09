//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_fee_total_response_dto.g.dart';

/// TranscriptFeeTotalResponseDto
///
/// Properties:
/// * [currency]
/// * [amount] - Exact decimal string; null when nothing is owed
/// * [requestCount]
@BuiltValue()
abstract class TranscriptFeeTotalResponseDto
    implements
        Built<
          TranscriptFeeTotalResponseDto,
          TranscriptFeeTotalResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Exact decimal string; null when nothing is owed
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  @BuiltValueField(wireName: r'request_count')
  num get requestCount;

  TranscriptFeeTotalResponseDto._();

  factory TranscriptFeeTotalResponseDto([
    void updates(TranscriptFeeTotalResponseDtoBuilder b),
  ]) = _$TranscriptFeeTotalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptFeeTotalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptFeeTotalResponseDto> get serializer =>
      _$TranscriptFeeTotalResponseDtoSerializer();
}

class _$TranscriptFeeTotalResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptFeeTotalResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptFeeTotalResponseDto,
    _$TranscriptFeeTotalResponseDto,
  ];

  @override
  final String wireName = r'TranscriptFeeTotalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptFeeTotalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'amount';
    yield object.amount == null
        ? null
        : serializers.serialize(
            object.amount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'request_count';
    yield serializers.serialize(
      object.requestCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptFeeTotalResponseDto object, {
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
    required TranscriptFeeTotalResponseDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.amount = valueDes;
          break;
        case r'request_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.requestCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptFeeTotalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptFeeTotalResponseDtoBuilder();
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
