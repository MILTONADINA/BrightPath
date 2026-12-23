//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commercial_policy_publish_dto.g.dart';

/// CommercialPolicyPublishDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class CommercialPolicyPublishDto
    implements
        Built<CommercialPolicyPublishDto, CommercialPolicyPublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CommercialPolicyPublishDto._();

  factory CommercialPolicyPublishDto(
          [void updates(CommercialPolicyPublishDtoBuilder b)]) =
      _$CommercialPolicyPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommercialPolicyPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommercialPolicyPublishDto> get serializer =>
      _$CommercialPolicyPublishDtoSerializer();
}

class _$CommercialPolicyPublishDtoSerializer
    implements PrimitiveSerializer<CommercialPolicyPublishDto> {
  @override
  final Iterable<Type> types = const [
    CommercialPolicyPublishDto,
    _$CommercialPolicyPublishDto
  ];

  @override
  final String wireName = r'CommercialPolicyPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommercialPolicyPublishDto object, {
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
    CommercialPolicyPublishDto object, {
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
    required CommercialPolicyPublishDtoBuilder result,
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
  CommercialPolicyPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommercialPolicyPublishDtoBuilder();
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
