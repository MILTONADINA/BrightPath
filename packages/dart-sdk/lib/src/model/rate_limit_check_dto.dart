//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/rate_limit_config_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rate_limit_check_dto.g.dart';

/// RateLimitCheckDto
///
/// Properties:
/// * [tenantId] - Ignored — tenant resolved from JWT
/// * [requestedCount] - Number of invites the caller wants to send
/// * [config] - Client-supplied config override
@BuiltValue()
abstract class RateLimitCheckDto
    implements Built<RateLimitCheckDto, RateLimitCheckDtoBuilder> {
  /// Ignored — tenant resolved from JWT
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  /// Number of invites the caller wants to send
  @BuiltValueField(wireName: r'requestedCount')
  num get requestedCount;

  /// Client-supplied config override
  @BuiltValueField(wireName: r'config')
  RateLimitConfigDto? get config;

  RateLimitCheckDto._();

  factory RateLimitCheckDto([void updates(RateLimitCheckDtoBuilder b)]) =
      _$RateLimitCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RateLimitCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RateLimitCheckDto> get serializer =>
      _$RateLimitCheckDtoSerializer();
}

class _$RateLimitCheckDtoSerializer
    implements PrimitiveSerializer<RateLimitCheckDto> {
  @override
  final Iterable<Type> types = const [RateLimitCheckDto, _$RateLimitCheckDto];

  @override
  final String wireName = r'RateLimitCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RateLimitCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'requestedCount';
    yield serializers.serialize(
      object.requestedCount,
      specifiedType: const FullType(num),
    );
    if (object.config != null) {
      yield r'config';
      yield serializers.serialize(
        object.config,
        specifiedType: const FullType(RateLimitConfigDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RateLimitCheckDto object, {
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
    required RateLimitCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'requestedCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.requestedCount = valueDes;
          break;
        case r'config':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RateLimitConfigDto),
                  )
                  as RateLimitConfigDto;
          result.config.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RateLimitCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RateLimitCheckDtoBuilder();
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
