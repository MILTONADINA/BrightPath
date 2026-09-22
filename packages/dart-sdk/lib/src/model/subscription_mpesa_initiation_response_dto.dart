//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscription_mpesa_initiation_response_dto.g.dart';

/// SubscriptionMpesaInitiationResponseDto
///
/// Properties:
/// * [success]
/// * [checkoutRequestId]
/// * [merchantRequestId]
/// * [message]
@BuiltValue()
abstract class SubscriptionMpesaInitiationResponseDto
    implements
        Built<
          SubscriptionMpesaInitiationResponseDto,
          SubscriptionMpesaInitiationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'checkout_request_id')
  String get checkoutRequestId;

  @BuiltValueField(wireName: r'merchant_request_id')
  String get merchantRequestId;

  @BuiltValueField(wireName: r'message')
  String get message;

  SubscriptionMpesaInitiationResponseDto._();

  factory SubscriptionMpesaInitiationResponseDto([
    void updates(SubscriptionMpesaInitiationResponseDtoBuilder b),
  ]) = _$SubscriptionMpesaInitiationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionMpesaInitiationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscriptionMpesaInitiationResponseDto> get serializer =>
      _$SubscriptionMpesaInitiationResponseDtoSerializer();
}

class _$SubscriptionMpesaInitiationResponseDtoSerializer
    implements PrimitiveSerializer<SubscriptionMpesaInitiationResponseDto> {
  @override
  final Iterable<Type> types = const [
    SubscriptionMpesaInitiationResponseDto,
    _$SubscriptionMpesaInitiationResponseDto,
  ];

  @override
  final String wireName = r'SubscriptionMpesaInitiationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscriptionMpesaInitiationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'checkout_request_id';
    yield serializers.serialize(
      object.checkoutRequestId,
      specifiedType: const FullType(String),
    );
    yield r'merchant_request_id';
    yield serializers.serialize(
      object.merchantRequestId,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubscriptionMpesaInitiationResponseDto object, {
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
    required SubscriptionMpesaInitiationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'checkout_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkoutRequestId = valueDes;
          break;
        case r'merchant_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.merchantRequestId = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubscriptionMpesaInitiationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscriptionMpesaInitiationResponseDtoBuilder();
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
