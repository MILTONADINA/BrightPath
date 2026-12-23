//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:brightpath_mobile_api/src/model/notification_inbox_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_mobile_api/src/model/notification_inbox_item_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_inbox_page_dto.g.dart';

/// NotificationInboxPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class NotificationInboxPageDto
    implements
        Built<NotificationInboxPageDto, NotificationInboxPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<NotificationInboxItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  NotificationInboxMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  NotificationInboxPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  NotificationInboxPageDto._();

  factory NotificationInboxPageDto(
          [void updates(NotificationInboxPageDtoBuilder b)]) =
      _$NotificationInboxPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NotificationInboxPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationInboxPageDto> get serializer =>
      _$NotificationInboxPageDtoSerializer();
}

class _$NotificationInboxPageDtoSerializer
    implements PrimitiveSerializer<NotificationInboxPageDto> {
  @override
  final Iterable<Type> types = const [
    NotificationInboxPageDto,
    _$NotificationInboxPageDto
  ];

  @override
  final String wireName = r'NotificationInboxPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationInboxPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(NotificationInboxItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(NotificationInboxMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(NotificationInboxPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NotificationInboxPageDto object, {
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
    required NotificationInboxPageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(NotificationInboxItemDto)]),
          ) as BuiltList<NotificationInboxItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(NotificationInboxMetaDto),
          ) as NotificationInboxMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(NotificationInboxPageDtoPaginationEnum),
          ) as NotificationInboxPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NotificationInboxPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationInboxPageDtoBuilder();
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

class NotificationInboxPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const NotificationInboxPageDtoPaginationEnum LIVE_KEYSET =
      _$notificationInboxPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<NotificationInboxPageDtoPaginationEnum> get serializer =>
      _$notificationInboxPageDtoPaginationEnumSerializer;

  const NotificationInboxPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<NotificationInboxPageDtoPaginationEnum> get values =>
      _$notificationInboxPageDtoPaginationEnumValues;
  static NotificationInboxPageDtoPaginationEnum valueOf(String name) =>
      _$notificationInboxPageDtoPaginationEnumValueOf(name);
}
