//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_revenue_trend_response_dto.g.dart';

/// OwnerRevenueTrendResponseDto
///
/// Properties:
/// * [month]
/// * [amount]
@BuiltValue()
abstract class OwnerRevenueTrendResponseDto
    implements
        Built<
          OwnerRevenueTrendResponseDto,
          OwnerRevenueTrendResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'month')
  String get month;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  OwnerRevenueTrendResponseDto._();

  factory OwnerRevenueTrendResponseDto([
    void updates(OwnerRevenueTrendResponseDtoBuilder b),
  ]) = _$OwnerRevenueTrendResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerRevenueTrendResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerRevenueTrendResponseDto> get serializer =>
      _$OwnerRevenueTrendResponseDtoSerializer();
}

class _$OwnerRevenueTrendResponseDtoSerializer
    implements PrimitiveSerializer<OwnerRevenueTrendResponseDto> {
  @override
  final Iterable<Type> types = const [
    OwnerRevenueTrendResponseDto,
    _$OwnerRevenueTrendResponseDto,
  ];

  @override
  final String wireName = r'OwnerRevenueTrendResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerRevenueTrendResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'month';
    yield serializers.serialize(
      object.month,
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
    OwnerRevenueTrendResponseDto object, {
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
    required OwnerRevenueTrendResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'month':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.month = valueDes;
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
  OwnerRevenueTrendResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerRevenueTrendResponseDtoBuilder();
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
