//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'block_user_dto.g.dart';

/// BlockUserDto
///
/// Properties:
/// * [intentId] - Idempotency key for this block request
/// * [blockeeId] - The user to block (the caller is the blocker)
@BuiltValue()
abstract class BlockUserDto
    implements Built<BlockUserDto, BlockUserDtoBuilder> {
  /// Idempotency key for this block request
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The user to block (the caller is the blocker)
  @BuiltValueField(wireName: r'blockee_id')
  String get blockeeId;

  BlockUserDto._();

  factory BlockUserDto([void updates(BlockUserDtoBuilder b)]) = _$BlockUserDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BlockUserDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BlockUserDto> get serializer => _$BlockUserDtoSerializer();
}

class _$BlockUserDtoSerializer implements PrimitiveSerializer<BlockUserDto> {
  @override
  final Iterable<Type> types = const [BlockUserDto, _$BlockUserDto];

  @override
  final String wireName = r'BlockUserDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BlockUserDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'blockee_id';
    yield serializers.serialize(
      object.blockeeId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BlockUserDto object, {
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
    required BlockUserDtoBuilder result,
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
        case r'blockee_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.blockeeId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BlockUserDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BlockUserDtoBuilder();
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
