//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_intent_dto.g.dart';

/// LocalePolicyIntentDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class LocalePolicyIntentDto
    implements Built<LocalePolicyIntentDto, LocalePolicyIntentDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LocalePolicyIntentDto._();

  factory LocalePolicyIntentDto(
      [void updates(LocalePolicyIntentDtoBuilder b)]) = _$LocalePolicyIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyIntentDto> get serializer =>
      _$LocalePolicyIntentDtoSerializer();
}

class _$LocalePolicyIntentDtoSerializer
    implements PrimitiveSerializer<LocalePolicyIntentDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyIntentDto,
    _$LocalePolicyIntentDto
  ];

  @override
  final String wireName = r'LocalePolicyIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyIntentDto object, {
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
    LocalePolicyIntentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LocalePolicyIntentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  LocalePolicyIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyIntentDtoBuilder();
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
