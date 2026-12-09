//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_outbox_item_dto.g.dart';

/// CommOutboxItemDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [purpose]
/// * [recipientRelationshipId]
/// * [reservedSegments]
/// * [suppressionReason]
/// * [createdAt]
@BuiltValue()
abstract class CommOutboxItemDto
    implements Built<CommOutboxItemDto, CommOutboxItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'recipient_relationship_id')
  String get recipientRelationshipId;

  @BuiltValueField(wireName: r'reserved_segments')
  num get reservedSegments;

  @BuiltValueField(wireName: r'suppression_reason')
  String? get suppressionReason;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  CommOutboxItemDto._();

  factory CommOutboxItemDto([void updates(CommOutboxItemDtoBuilder b)]) =
      _$CommOutboxItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommOutboxItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommOutboxItemDto> get serializer =>
      _$CommOutboxItemDtoSerializer();
}

class _$CommOutboxItemDtoSerializer
    implements PrimitiveSerializer<CommOutboxItemDto> {
  @override
  final Iterable<Type> types = const [CommOutboxItemDto, _$CommOutboxItemDto];

  @override
  final String wireName = r'CommOutboxItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommOutboxItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'recipient_relationship_id';
    yield serializers.serialize(
      object.recipientRelationshipId,
      specifiedType: const FullType(String),
    );
    yield r'reserved_segments';
    yield serializers.serialize(
      object.reservedSegments,
      specifiedType: const FullType(num),
    );
    yield r'suppression_reason';
    yield object.suppressionReason == null
        ? null
        : serializers.serialize(
            object.suppressionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommOutboxItemDto object, {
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
    required CommOutboxItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'recipient_relationship_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRelationshipId = valueDes;
          break;
        case r'reserved_segments':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reservedSegments = valueDes;
          break;
        case r'suppression_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.suppressionReason = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommOutboxItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommOutboxItemDtoBuilder();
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
