//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'committed_actor_dto.g.dart';

/// CommittedActorDto
///
/// Properties:
/// * [personId] - The person the commit record stores
/// * [displayName] - Their name in this tenant; null when this tenant holds no name for them or they have left it
@BuiltValue()
abstract class CommittedActorDto
    implements Built<CommittedActorDto, CommittedActorDtoBuilder> {
  /// The person the commit record stores
  @BuiltValueField(wireName: r'person_id')
  String get personId;

  /// Their name in this tenant; null when this tenant holds no name for them or they have left it
  @BuiltValueField(wireName: r'display_name')
  String? get displayName;

  CommittedActorDto._();

  factory CommittedActorDto([void updates(CommittedActorDtoBuilder b)]) =
      _$CommittedActorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommittedActorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommittedActorDto> get serializer =>
      _$CommittedActorDtoSerializer();
}

class _$CommittedActorDtoSerializer
    implements PrimitiveSerializer<CommittedActorDto> {
  @override
  final Iterable<Type> types = const [CommittedActorDto, _$CommittedActorDto];

  @override
  final String wireName = r'CommittedActorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommittedActorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'person_id';
    yield serializers.serialize(
      object.personId,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield object.displayName == null
        ? null
        : serializers.serialize(
            object.displayName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommittedActorDto object, {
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
    required CommittedActorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'person_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.personId = valueDes;
          break;
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommittedActorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommittedActorDtoBuilder();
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
