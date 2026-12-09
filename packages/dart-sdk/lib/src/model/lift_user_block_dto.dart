//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lift_user_block_dto.g.dart';

/// LiftUserBlockDto
///
/// Properties:
/// * [intentId] - Idempotency key for this lift (FR-026)
/// * [baseVersion] - Version the caller last read (compare-and-set)
@BuiltValue()
abstract class LiftUserBlockDto
    implements Built<LiftUserBlockDto, LiftUserBlockDtoBuilder> {
  /// Idempotency key for this lift (FR-026)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  LiftUserBlockDto._();

  factory LiftUserBlockDto([void updates(LiftUserBlockDtoBuilder b)]) =
      _$LiftUserBlockDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LiftUserBlockDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LiftUserBlockDto> get serializer =>
      _$LiftUserBlockDtoSerializer();
}

class _$LiftUserBlockDtoSerializer
    implements PrimitiveSerializer<LiftUserBlockDto> {
  @override
  final Iterable<Type> types = const [LiftUserBlockDto, _$LiftUserBlockDto];

  @override
  final String wireName = r'LiftUserBlockDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LiftUserBlockDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LiftUserBlockDto object, {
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
    required LiftUserBlockDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LiftUserBlockDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LiftUserBlockDtoBuilder();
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
