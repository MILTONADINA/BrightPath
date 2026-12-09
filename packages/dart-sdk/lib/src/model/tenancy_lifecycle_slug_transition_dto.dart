//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_slug_transition_dto.g.dart';

/// TenancyLifecycleSlugTransitionDto
///
/// Properties:
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleSlugTransitionDto
    implements
        Built<
          TenancyLifecycleSlugTransitionDto,
          TenancyLifecycleSlugTransitionDtoBuilder
        > {
  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleSlugTransitionDto._();

  factory TenancyLifecycleSlugTransitionDto([
    void updates(TenancyLifecycleSlugTransitionDtoBuilder b),
  ]) = _$TenancyLifecycleSlugTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSlugTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSlugTransitionDto> get serializer =>
      _$TenancyLifecycleSlugTransitionDtoSerializer();
}

class _$TenancyLifecycleSlugTransitionDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSlugTransitionDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSlugTransitionDto,
    _$TenancyLifecycleSlugTransitionDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSlugTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSlugTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleSlugTransitionDto object, {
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
    required TenancyLifecycleSlugTransitionDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleSlugTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSlugTransitionDtoBuilder();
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
