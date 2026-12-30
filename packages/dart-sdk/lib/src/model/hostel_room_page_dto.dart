//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/hostel_room_view_dto.dart';
import 'package:brightpath_api/src/model/accommodation_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hostel_room_page_dto.g.dart';

/// HostelRoomPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class HostelRoomPageDto
    implements Built<HostelRoomPageDto, HostelRoomPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<HostelRoomViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  AccommodationPageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  HostelRoomPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  HostelRoomPageDto._();

  factory HostelRoomPageDto([void updates(HostelRoomPageDtoBuilder b)]) =
      _$HostelRoomPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HostelRoomPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HostelRoomPageDto> get serializer =>
      _$HostelRoomPageDtoSerializer();
}

class _$HostelRoomPageDtoSerializer
    implements PrimitiveSerializer<HostelRoomPageDto> {
  @override
  final Iterable<Type> types = const [HostelRoomPageDto, _$HostelRoomPageDto];

  @override
  final String wireName = r'HostelRoomPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HostelRoomPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(HostelRoomViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AccommodationPageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(HostelRoomPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HostelRoomPageDto object, {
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
    required HostelRoomPageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(HostelRoomViewDto)]),
          ) as BuiltList<HostelRoomViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AccommodationPageMetaDto),
          ) as AccommodationPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(HostelRoomPageDtoPaginationEnum),
          ) as HostelRoomPageDtoPaginationEnum;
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
  HostelRoomPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HostelRoomPageDtoBuilder();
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

class HostelRoomPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const HostelRoomPageDtoPaginationEnum LIVE_KEYSET =
      _$hostelRoomPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<HostelRoomPageDtoPaginationEnum> get serializer =>
      _$hostelRoomPageDtoPaginationEnumSerializer;

  const HostelRoomPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<HostelRoomPageDtoPaginationEnum> get values =>
      _$hostelRoomPageDtoPaginationEnumValues;
  static HostelRoomPageDtoPaginationEnum valueOf(String name) =>
      _$hostelRoomPageDtoPaginationEnumValueOf(name);
}
