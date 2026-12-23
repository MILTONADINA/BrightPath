//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/hostel_allocation_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/accommodation_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hostel_allocation_page_dto.g.dart';

/// HostelAllocationPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class HostelAllocationPageDto
    implements Built<HostelAllocationPageDto, HostelAllocationPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<HostelAllocationViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  AccommodationPageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  HostelAllocationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  HostelAllocationPageDto._();

  factory HostelAllocationPageDto(
          [void updates(HostelAllocationPageDtoBuilder b)]) =
      _$HostelAllocationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HostelAllocationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HostelAllocationPageDto> get serializer =>
      _$HostelAllocationPageDtoSerializer();
}

class _$HostelAllocationPageDtoSerializer
    implements PrimitiveSerializer<HostelAllocationPageDto> {
  @override
  final Iterable<Type> types = const [
    HostelAllocationPageDto,
    _$HostelAllocationPageDto
  ];

  @override
  final String wireName = r'HostelAllocationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HostelAllocationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(HostelAllocationViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AccommodationPageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(HostelAllocationPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HostelAllocationPageDto object, {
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
    required HostelAllocationPageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(HostelAllocationViewDto)]),
          ) as BuiltList<HostelAllocationViewDto>;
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
            specifiedType:
                const FullType(HostelAllocationPageDtoPaginationEnum),
          ) as HostelAllocationPageDtoPaginationEnum;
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
  HostelAllocationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HostelAllocationPageDtoBuilder();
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

class HostelAllocationPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const HostelAllocationPageDtoPaginationEnum LIVE_KEYSET =
      _$hostelAllocationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<HostelAllocationPageDtoPaginationEnum> get serializer =>
      _$hostelAllocationPageDtoPaginationEnumSerializer;

  const HostelAllocationPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<HostelAllocationPageDtoPaginationEnum> get values =>
      _$hostelAllocationPageDtoPaginationEnumValues;
  static HostelAllocationPageDtoPaginationEnum valueOf(String name) =>
      _$hostelAllocationPageDtoPaginationEnumValueOf(name);
}
