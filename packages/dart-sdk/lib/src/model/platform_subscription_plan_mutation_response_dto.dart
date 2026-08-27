//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_subscription_plan_mutation_response_dto.g.dart';

/// PlatformSubscriptionPlanMutationResponseDto
///
/// Properties:
/// * [success]
/// * [id]
/// * [message]
@BuiltValue()
abstract class PlatformSubscriptionPlanMutationResponseDto
    implements
        Built<
          PlatformSubscriptionPlanMutationResponseDto,
          PlatformSubscriptionPlanMutationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'id')
  String? get id;

  @BuiltValueField(wireName: r'message')
  String? get message;

  PlatformSubscriptionPlanMutationResponseDto._();

  factory PlatformSubscriptionPlanMutationResponseDto([
    void updates(PlatformSubscriptionPlanMutationResponseDtoBuilder b),
  ]) = _$PlatformSubscriptionPlanMutationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformSubscriptionPlanMutationResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformSubscriptionPlanMutationResponseDto>
  get serializer => _$PlatformSubscriptionPlanMutationResponseDtoSerializer();
}

class _$PlatformSubscriptionPlanMutationResponseDtoSerializer
    implements
        PrimitiveSerializer<PlatformSubscriptionPlanMutationResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformSubscriptionPlanMutationResponseDto,
    _$PlatformSubscriptionPlanMutationResponseDto,
  ];

  @override
  final String wireName = r'PlatformSubscriptionPlanMutationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformSubscriptionPlanMutationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformSubscriptionPlanMutationResponseDto object, {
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
    required PlatformSubscriptionPlanMutationResponseDtoBuilder result,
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
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
  PlatformSubscriptionPlanMutationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformSubscriptionPlanMutationResponseDtoBuilder();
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
