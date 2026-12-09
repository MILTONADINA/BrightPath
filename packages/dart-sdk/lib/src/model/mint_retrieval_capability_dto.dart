//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mint_retrieval_capability_dto.g.dart';

/// MintRetrievalCapabilityDto
///
/// Properties:
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class MintRetrievalCapabilityDto
    implements
        Built<MintRetrievalCapabilityDto, MintRetrievalCapabilityDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  MintRetrievalCapabilityDto._();

  factory MintRetrievalCapabilityDto([
    void updates(MintRetrievalCapabilityDtoBuilder b),
  ]) = _$MintRetrievalCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MintRetrievalCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MintRetrievalCapabilityDto> get serializer =>
      _$MintRetrievalCapabilityDtoSerializer();
}

class _$MintRetrievalCapabilityDtoSerializer
    implements PrimitiveSerializer<MintRetrievalCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    MintRetrievalCapabilityDto,
    _$MintRetrievalCapabilityDto,
  ];

  @override
  final String wireName = r'MintRetrievalCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MintRetrievalCapabilityDto object, {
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
    MintRetrievalCapabilityDto object, {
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
    required MintRetrievalCapabilityDtoBuilder result,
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
  MintRetrievalCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MintRetrievalCapabilityDtoBuilder();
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
