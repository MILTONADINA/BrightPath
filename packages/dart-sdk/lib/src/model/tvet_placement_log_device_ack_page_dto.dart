//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_log_device_ack_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_log_device_ack_page_dto.g.dart';

/// TvetPlacementLogDeviceAckPageDto
///
/// Properties:
/// * [items]
/// * [page]
/// * [limit]
/// * [hasMore] - More devices exist beyond this page
@BuiltValue()
abstract class TvetPlacementLogDeviceAckPageDto
    implements
        Built<
          TvetPlacementLogDeviceAckPageDto,
          TvetPlacementLogDeviceAckPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<TvetPlacementLogDeviceAckDto> get items;

  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  /// More devices exist beyond this page
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  TvetPlacementLogDeviceAckPageDto._();

  factory TvetPlacementLogDeviceAckPageDto([
    void updates(TvetPlacementLogDeviceAckPageDtoBuilder b),
  ]) = _$TvetPlacementLogDeviceAckPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementLogDeviceAckPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementLogDeviceAckPageDto> get serializer =>
      _$TvetPlacementLogDeviceAckPageDtoSerializer();
}

class _$TvetPlacementLogDeviceAckPageDtoSerializer
    implements PrimitiveSerializer<TvetPlacementLogDeviceAckPageDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementLogDeviceAckPageDto,
    _$TvetPlacementLogDeviceAckPageDto,
  ];

  @override
  final String wireName = r'TvetPlacementLogDeviceAckPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementLogDeviceAckPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementLogDeviceAckDto),
      ]),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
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
    TvetPlacementLogDeviceAckPageDto object, {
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
    required TvetPlacementLogDeviceAckPageDtoBuilder result,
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
                      FullType(TvetPlacementLogDeviceAckDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementLogDeviceAckDto>;
          result.items.replace(valueDes);
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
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
  TvetPlacementLogDeviceAckPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementLogDeviceAckPageDtoBuilder();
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
