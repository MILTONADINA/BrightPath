//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_reserve_slug_dto.g.dart';

/// TenancyLifecycleReserveSlugDto
///
/// Properties:
/// * [slug] - Lower-case DNS label (3-63 chars). Not normalised: send it exact.
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleReserveSlugDto
    implements
        Built<
          TenancyLifecycleReserveSlugDto,
          TenancyLifecycleReserveSlugDtoBuilder
        > {
  /// Lower-case DNS label (3-63 chars). Not normalised: send it exact.
  @BuiltValueField(wireName: r'slug')
  String get slug;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleReserveSlugDto._();

  factory TenancyLifecycleReserveSlugDto([
    void updates(TenancyLifecycleReserveSlugDtoBuilder b),
  ]) = _$TenancyLifecycleReserveSlugDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleReserveSlugDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleReserveSlugDto> get serializer =>
      _$TenancyLifecycleReserveSlugDtoSerializer();
}

class _$TenancyLifecycleReserveSlugDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleReserveSlugDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleReserveSlugDto,
    _$TenancyLifecycleReserveSlugDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleReserveSlugDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleReserveSlugDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'slug';
    yield serializers.serialize(
      object.slug,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleReserveSlugDto object, {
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
    required TenancyLifecycleReserveSlugDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'slug':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.slug = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleReserveSlugDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleReserveSlugDtoBuilder();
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
