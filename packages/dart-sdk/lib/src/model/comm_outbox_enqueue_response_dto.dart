//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_outbox_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_outbox_audience_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_outbox_enqueue_response_dto.g.dart';

/// CommOutboxEnqueueResponseDto
///
/// Properties:
/// * [intentId]
/// * [replayed]
/// * [audience]
/// * [queued]
/// * [reservedSegments]
/// * [items]
@BuiltValue()
abstract class CommOutboxEnqueueResponseDto
    implements
        Built<
          CommOutboxEnqueueResponseDto,
          CommOutboxEnqueueResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'audience')
  CommOutboxAudienceDto get audience;

  @BuiltValueField(wireName: r'queued')
  num get queued;

  @BuiltValueField(wireName: r'reserved_segments')
  num get reservedSegments;

  @BuiltValueField(wireName: r'items')
  BuiltList<CommOutboxItemDto> get items;

  CommOutboxEnqueueResponseDto._();

  factory CommOutboxEnqueueResponseDto([
    void updates(CommOutboxEnqueueResponseDtoBuilder b),
  ]) = _$CommOutboxEnqueueResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommOutboxEnqueueResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommOutboxEnqueueResponseDto> get serializer =>
      _$CommOutboxEnqueueResponseDtoSerializer();
}

class _$CommOutboxEnqueueResponseDtoSerializer
    implements PrimitiveSerializer<CommOutboxEnqueueResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommOutboxEnqueueResponseDto,
    _$CommOutboxEnqueueResponseDto,
  ];

  @override
  final String wireName = r'CommOutboxEnqueueResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommOutboxEnqueueResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(CommOutboxAudienceDto),
    );
    yield r'queued';
    yield serializers.serialize(
      object.queued,
      specifiedType: const FullType(num),
    );
    yield r'reserved_segments';
    yield serializers.serialize(
      object.reservedSegments,
      specifiedType: const FullType(num),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(CommOutboxItemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommOutboxEnqueueResponseDto object, {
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
    required CommOutboxEnqueueResponseDtoBuilder result,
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
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CommOutboxAudienceDto),
                  )
                  as CommOutboxAudienceDto;
          result.audience.replace(valueDes);
          break;
        case r'queued':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.queued = valueDes;
          break;
        case r'reserved_segments':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reservedSegments = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommOutboxItemDto),
                    ]),
                  )
                  as BuiltList<CommOutboxItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommOutboxEnqueueResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommOutboxEnqueueResponseDtoBuilder();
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
