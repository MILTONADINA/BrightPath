//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'increment_usage_dto.g.dart';

/// IncrementUsageDto
///
/// Properties:
/// * [tenantId] - IGNORED. Tenant is always derived from the authenticated JWT (R6-05).
/// * [requestId] - Client correlation id (optional).
/// * [featureKey] - Feature key to increment
/// * [increment] - Amount to increment by
@BuiltValue()
abstract class IncrementUsageDto
    implements Built<IncrementUsageDto, IncrementUsageDtoBuilder> {
  /// IGNORED. Tenant is always derived from the authenticated JWT (R6-05).
  @Deprecated('tenantId has been deprecated')
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  /// Client correlation id (optional).
  @BuiltValueField(wireName: r'requestId')
  String? get requestId;

  /// Feature key to increment
  @BuiltValueField(wireName: r'featureKey')
  String get featureKey;

  /// Amount to increment by
  @BuiltValueField(wireName: r'increment')
  num get increment;

  IncrementUsageDto._();

  factory IncrementUsageDto([void updates(IncrementUsageDtoBuilder b)]) =
      _$IncrementUsageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IncrementUsageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IncrementUsageDto> get serializer =>
      _$IncrementUsageDtoSerializer();
}

class _$IncrementUsageDtoSerializer
    implements PrimitiveSerializer<IncrementUsageDto> {
  @override
  final Iterable<Type> types = const [IncrementUsageDto, _$IncrementUsageDto];

  @override
  final String wireName = r'IncrementUsageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IncrementUsageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.requestId != null) {
      yield r'requestId';
      yield serializers.serialize(
        object.requestId,
        specifiedType: const FullType(String),
      );
    }
    yield r'featureKey';
    yield serializers.serialize(
      object.featureKey,
      specifiedType: const FullType(String),
    );
    yield r'increment';
    yield serializers.serialize(
      object.increment,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IncrementUsageDto object, {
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
    required IncrementUsageDtoBuilder result,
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
        case r'requestId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
          break;
        case r'featureKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.featureKey = valueDes;
          break;
        case r'increment':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.increment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IncrementUsageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IncrementUsageDtoBuilder();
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
