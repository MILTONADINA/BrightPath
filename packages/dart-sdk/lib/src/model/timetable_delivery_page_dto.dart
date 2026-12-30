//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timetable_delivery_state_dto.dart';
import 'package:brightpath_api/src/model/timetable_version_list_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_delivery_page_dto.g.dart';

/// TimetableDeliveryPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TimetableDeliveryPageDto
    implements
        Built<TimetableDeliveryPageDto, TimetableDeliveryPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  TimetableDeliveryPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<TimetableDeliveryStateDto> get data;

  @BuiltValueField(wireName: r'meta')
  TimetableVersionListPageMetaDto get meta;

  TimetableDeliveryPageDto._();

  factory TimetableDeliveryPageDto(
          [void updates(TimetableDeliveryPageDtoBuilder b)]) =
      _$TimetableDeliveryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableDeliveryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableDeliveryPageDto> get serializer =>
      _$TimetableDeliveryPageDtoSerializer();
}

class _$TimetableDeliveryPageDtoSerializer
    implements PrimitiveSerializer<TimetableDeliveryPageDto> {
  @override
  final Iterable<Type> types = const [
    TimetableDeliveryPageDto,
    _$TimetableDeliveryPageDto
  ];

  @override
  final String wireName = r'TimetableDeliveryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableDeliveryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(TimetableDeliveryPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(TimetableDeliveryStateDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TimetableVersionListPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableDeliveryPageDto object, {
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
    required TimetableDeliveryPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(TimetableDeliveryPageDtoPaginationEnum),
          ) as TimetableDeliveryPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TimetableDeliveryStateDto)]),
          ) as BuiltList<TimetableDeliveryStateDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableVersionListPageMetaDto),
          ) as TimetableVersionListPageMetaDto;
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
  TimetableDeliveryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableDeliveryPageDtoBuilder();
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

class TimetableDeliveryPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TimetableDeliveryPageDtoPaginationEnum LIVE_KEYSET =
      _$timetableDeliveryPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<TimetableDeliveryPageDtoPaginationEnum> get serializer =>
      _$timetableDeliveryPageDtoPaginationEnumSerializer;

  const TimetableDeliveryPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<TimetableDeliveryPageDtoPaginationEnum> get values =>
      _$timetableDeliveryPageDtoPaginationEnumValues;
  static TimetableDeliveryPageDtoPaginationEnum valueOf(String name) =>
      _$timetableDeliveryPageDtoPaginationEnumValueOf(name);
}
