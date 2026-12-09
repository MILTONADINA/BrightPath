//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activated_subscription_response.g.dart';

/// ActivatedSubscriptionResponse
///
/// Properties:
/// * [id]
/// * [status]
/// * [currentPeriodEnd]
@BuiltValue()
abstract class ActivatedSubscriptionResponse
    implements
        Built<
          ActivatedSubscriptionResponse,
          ActivatedSubscriptionResponseBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'current_period_end')
  DateTime? get currentPeriodEnd;

  ActivatedSubscriptionResponse._();

  factory ActivatedSubscriptionResponse([
    void updates(ActivatedSubscriptionResponseBuilder b),
  ]) = _$ActivatedSubscriptionResponse;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivatedSubscriptionResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivatedSubscriptionResponse> get serializer =>
      _$ActivatedSubscriptionResponseSerializer();
}

class _$ActivatedSubscriptionResponseSerializer
    implements PrimitiveSerializer<ActivatedSubscriptionResponse> {
  @override
  final Iterable<Type> types = const [
    ActivatedSubscriptionResponse,
    _$ActivatedSubscriptionResponse,
  ];

  @override
  final String wireName = r'ActivatedSubscriptionResponse';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivatedSubscriptionResponse object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'current_period_end';
    yield object.currentPeriodEnd == null
        ? null
        : serializers.serialize(
            object.currentPeriodEnd,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivatedSubscriptionResponse object, {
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
    required ActivatedSubscriptionResponseBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'current_period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.currentPeriodEnd = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivatedSubscriptionResponse deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivatedSubscriptionResponseBuilder();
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
