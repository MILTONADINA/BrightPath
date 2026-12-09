//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/identity_learner_relationship_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_learner_relationship_page_dto.g.dart';

/// IdentityLearnerRelationshipPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class IdentityLearnerRelationshipPageDto
    implements
        Built<
          IdentityLearnerRelationshipPageDto,
          IdentityLearnerRelationshipPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<IdentityLearnerRelationshipDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  IdentityLearnerRelationshipPageDto._();

  factory IdentityLearnerRelationshipPageDto([
    void updates(IdentityLearnerRelationshipPageDtoBuilder b),
  ]) = _$IdentityLearnerRelationshipPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityLearnerRelationshipPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityLearnerRelationshipPageDto> get serializer =>
      _$IdentityLearnerRelationshipPageDtoSerializer();
}

class _$IdentityLearnerRelationshipPageDtoSerializer
    implements PrimitiveSerializer<IdentityLearnerRelationshipPageDto> {
  @override
  final Iterable<Type> types = const [
    IdentityLearnerRelationshipPageDto,
    _$IdentityLearnerRelationshipPageDto,
  ];

  @override
  final String wireName = r'IdentityLearnerRelationshipPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityLearnerRelationshipPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(IdentityLearnerRelationshipDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityLearnerRelationshipPageDto object, {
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
    required IdentityLearnerRelationshipPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IdentityLearnerRelationshipDto),
                    ]),
                  )
                  as BuiltList<IdentityLearnerRelationshipDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityLearnerRelationshipPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityLearnerRelationshipPageDtoBuilder();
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
