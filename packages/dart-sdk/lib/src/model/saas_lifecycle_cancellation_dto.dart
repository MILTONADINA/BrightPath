//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_cancellation_dto.g.dart';

/// SaasLifecycleCancellationDto
///
/// Properties:
/// * [intentId] - Client intent id for idempotent replay
/// * [baseVersion] - Subscription version the caller last saw
/// * [effectiveAt] - Explicit effective instant (ISO 8601 with offset)
/// * [reason] - Reason for cancelling
@BuiltValue()
abstract class SaasLifecycleCancellationDto
    implements
        Built<
          SaasLifecycleCancellationDto,
          SaasLifecycleCancellationDtoBuilder
        > {
  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Subscription version the caller last saw
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Explicit effective instant (ISO 8601 with offset)
  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  /// Reason for cancelling
  @BuiltValueField(wireName: r'reason')
  String get reason;

  SaasLifecycleCancellationDto._();

  factory SaasLifecycleCancellationDto([
    void updates(SaasLifecycleCancellationDtoBuilder b),
  ]) = _$SaasLifecycleCancellationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleCancellationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleCancellationDto> get serializer =>
      _$SaasLifecycleCancellationDtoSerializer();
}

class _$SaasLifecycleCancellationDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleCancellationDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleCancellationDto,
    _$SaasLifecycleCancellationDto,
  ];

  @override
  final String wireName = r'SaasLifecycleCancellationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleCancellationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleCancellationDto object, {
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
    required SaasLifecycleCancellationDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAt = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleCancellationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleCancellationDtoBuilder();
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
