//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_envelope_limits_dto.g.dart';

/// TypedOfflineEnvelopeLimitsDto
///
/// Properties:
/// * [maxItems]
/// * [maxBytes]
@BuiltValue()
abstract class TypedOfflineEnvelopeLimitsDto
    implements
        Built<
          TypedOfflineEnvelopeLimitsDto,
          TypedOfflineEnvelopeLimitsDtoBuilder
        > {
  @BuiltValueField(wireName: r'max_items')
  num get maxItems;

  @BuiltValueField(wireName: r'max_bytes')
  num get maxBytes;

  TypedOfflineEnvelopeLimitsDto._();

  factory TypedOfflineEnvelopeLimitsDto([
    void updates(TypedOfflineEnvelopeLimitsDtoBuilder b),
  ]) = _$TypedOfflineEnvelopeLimitsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineEnvelopeLimitsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineEnvelopeLimitsDto> get serializer =>
      _$TypedOfflineEnvelopeLimitsDtoSerializer();
}

class _$TypedOfflineEnvelopeLimitsDtoSerializer
    implements PrimitiveSerializer<TypedOfflineEnvelopeLimitsDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineEnvelopeLimitsDto,
    _$TypedOfflineEnvelopeLimitsDto,
  ];

  @override
  final String wireName = r'TypedOfflineEnvelopeLimitsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineEnvelopeLimitsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'max_items';
    yield serializers.serialize(
      object.maxItems,
      specifiedType: const FullType(num),
    );
    yield r'max_bytes';
    yield serializers.serialize(
      object.maxBytes,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineEnvelopeLimitsDto object, {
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
    required TypedOfflineEnvelopeLimitsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'max_items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxItems = valueDes;
          break;
        case r'max_bytes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxBytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineEnvelopeLimitsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineEnvelopeLimitsDtoBuilder();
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
