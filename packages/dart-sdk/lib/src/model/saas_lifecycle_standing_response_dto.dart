//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_standing_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_standing_response_dto.g.dart';

/// SaasLifecycleStandingResponseDto
///
/// Properties:
/// * [subscription] - Null when the tenant has no subscription (no invented plan)
@BuiltValue()
abstract class SaasLifecycleStandingResponseDto
    implements
        Built<
          SaasLifecycleStandingResponseDto,
          SaasLifecycleStandingResponseDtoBuilder
        > {
  /// Null when the tenant has no subscription (no invented plan)
  @BuiltValueField(wireName: r'subscription')
  SaasLifecycleStandingDto? get subscription;

  SaasLifecycleStandingResponseDto._();

  factory SaasLifecycleStandingResponseDto([
    void updates(SaasLifecycleStandingResponseDtoBuilder b),
  ]) = _$SaasLifecycleStandingResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleStandingResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleStandingResponseDto> get serializer =>
      _$SaasLifecycleStandingResponseDtoSerializer();
}

class _$SaasLifecycleStandingResponseDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleStandingResponseDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleStandingResponseDto,
    _$SaasLifecycleStandingResponseDto,
  ];

  @override
  final String wireName = r'SaasLifecycleStandingResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleStandingResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subscription';
    yield object.subscription == null
        ? null
        : serializers.serialize(
            object.subscription,
            specifiedType: const FullType.nullable(SaasLifecycleStandingDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleStandingResponseDto object, {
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
    required SaasLifecycleStandingResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subscription':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SaasLifecycleStandingDto,
                    ),
                  )
                  as SaasLifecycleStandingDto?;
          if (valueDes == null) continue;
          result.subscription.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleStandingResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleStandingResponseDtoBuilder();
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
