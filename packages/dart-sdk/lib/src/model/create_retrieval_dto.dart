//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_retrieval_dto.g.dart';

/// CreateRetrievalDto
///
/// Properties:
/// * [recipientId] - The confirmed recipient this retrieval is bound to
@BuiltValue()
abstract class CreateRetrievalDto
    implements Built<CreateRetrievalDto, CreateRetrievalDtoBuilder> {
  /// The confirmed recipient this retrieval is bound to
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  CreateRetrievalDto._();

  factory CreateRetrievalDto([void updates(CreateRetrievalDtoBuilder b)]) =
      _$CreateRetrievalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRetrievalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRetrievalDto> get serializer =>
      _$CreateRetrievalDtoSerializer();
}

class _$CreateRetrievalDtoSerializer
    implements PrimitiveSerializer<CreateRetrievalDto> {
  @override
  final Iterable<Type> types = const [CreateRetrievalDto, _$CreateRetrievalDto];

  @override
  final String wireName = r'CreateRetrievalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRetrievalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRetrievalDto object, {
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
    required CreateRetrievalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipient_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recipientId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRetrievalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRetrievalDtoBuilder();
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
