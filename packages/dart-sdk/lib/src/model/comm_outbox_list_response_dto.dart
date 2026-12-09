//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_outbox_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_outbox_list_response_dto.g.dart';

/// CommOutboxListResponseDto
///
/// Properties:
/// * [items]
/// * [limit]
/// * [offset]
/// * [hasMore]
@BuiltValue()
abstract class CommOutboxListResponseDto
    implements
        Built<CommOutboxListResponseDto, CommOutboxListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CommOutboxItemDto> get items;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'offset')
  num get offset;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  CommOutboxListResponseDto._();

  factory CommOutboxListResponseDto([
    void updates(CommOutboxListResponseDtoBuilder b),
  ]) = _$CommOutboxListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommOutboxListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommOutboxListResponseDto> get serializer =>
      _$CommOutboxListResponseDtoSerializer();
}

class _$CommOutboxListResponseDtoSerializer
    implements PrimitiveSerializer<CommOutboxListResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommOutboxListResponseDto,
    _$CommOutboxListResponseDto,
  ];

  @override
  final String wireName = r'CommOutboxListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommOutboxListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(CommOutboxItemDto)]),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'offset';
    yield serializers.serialize(
      object.offset,
      specifiedType: const FullType(num),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommOutboxListResponseDto object, {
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
    required CommOutboxListResponseDtoBuilder result,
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
                      FullType(CommOutboxItemDto),
                    ]),
                  )
                  as BuiltList<CommOutboxItemDto>;
          result.items.replace(valueDes);
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offset = valueDes;
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommOutboxListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommOutboxListResponseDtoBuilder();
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
