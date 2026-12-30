//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_notification_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_notification_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_notification_list_dto.g.dart';

/// CommNotificationListDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class CommNotificationListDto
    implements Built<CommNotificationListDto, CommNotificationListDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<CommNotificationItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  CommNotificationPageMetaDto get meta;

  CommNotificationListDto._();

  factory CommNotificationListDto(
          [void updates(CommNotificationListDtoBuilder b)]) =
      _$CommNotificationListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommNotificationListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommNotificationListDto> get serializer =>
      _$CommNotificationListDtoSerializer();
}

class _$CommNotificationListDtoSerializer
    implements PrimitiveSerializer<CommNotificationListDto> {
  @override
  final Iterable<Type> types = const [
    CommNotificationListDto,
    _$CommNotificationListDto
  ];

  @override
  final String wireName = r'CommNotificationListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommNotificationListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(CommNotificationItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CommNotificationPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommNotificationListDto object, {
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
    required CommNotificationListDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CommNotificationItemDto)]),
          ) as BuiltList<CommNotificationItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommNotificationPageMetaDto),
          ) as CommNotificationPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommNotificationListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommNotificationListDtoBuilder();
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
