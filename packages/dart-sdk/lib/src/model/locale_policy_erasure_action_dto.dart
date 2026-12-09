//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_erasure_action_dto.g.dart';

/// LocalePolicyErasureActionDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class LocalePolicyErasureActionDto
    implements
        Built<
          LocalePolicyErasureActionDto,
          LocalePolicyErasureActionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LocalePolicyErasureActionDto._();

  factory LocalePolicyErasureActionDto([
    void updates(LocalePolicyErasureActionDtoBuilder b),
  ]) = _$LocalePolicyErasureActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyErasureActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyErasureActionDto> get serializer =>
      _$LocalePolicyErasureActionDtoSerializer();
}

class _$LocalePolicyErasureActionDtoSerializer
    implements PrimitiveSerializer<LocalePolicyErasureActionDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyErasureActionDto,
    _$LocalePolicyErasureActionDto,
  ];

  @override
  final String wireName = r'LocalePolicyErasureActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyErasureActionDto object, {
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
    LocalePolicyErasureActionDto object, {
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
    required LocalePolicyErasureActionDtoBuilder result,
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
  LocalePolicyErasureActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyErasureActionDtoBuilder();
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
