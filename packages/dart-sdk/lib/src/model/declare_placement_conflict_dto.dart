//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'declare_placement_conflict_dto.g.dart';

/// DeclarePlacementConflictDto
///
/// Properties:
/// * [intentId] - Client intent identity; a retry with the same value returns the stored declaration
/// * [actorId] - Actor who has a conflict of interest for this placement; they may not approve it
/// * [reason] - Reason recorded with the declaration
@BuiltValue()
abstract class DeclarePlacementConflictDto
    implements
        Built<DeclarePlacementConflictDto, DeclarePlacementConflictDtoBuilder> {
  /// Client intent identity; a retry with the same value returns the stored declaration
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Actor who has a conflict of interest for this placement; they may not approve it
  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  /// Reason recorded with the declaration
  @BuiltValueField(wireName: r'reason')
  String get reason;

  DeclarePlacementConflictDto._();

  factory DeclarePlacementConflictDto([
    void updates(DeclarePlacementConflictDtoBuilder b),
  ]) = _$DeclarePlacementConflictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DeclarePlacementConflictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DeclarePlacementConflictDto> get serializer =>
      _$DeclarePlacementConflictDtoSerializer();
}

class _$DeclarePlacementConflictDtoSerializer
    implements PrimitiveSerializer<DeclarePlacementConflictDto> {
  @override
  final Iterable<Type> types = const [
    DeclarePlacementConflictDto,
    _$DeclarePlacementConflictDto,
  ];

  @override
  final String wireName = r'DeclarePlacementConflictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DeclarePlacementConflictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DeclarePlacementConflictDto object, {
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
    required DeclarePlacementConflictDtoBuilder result,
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
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DeclarePlacementConflictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DeclarePlacementConflictDtoBuilder();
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
