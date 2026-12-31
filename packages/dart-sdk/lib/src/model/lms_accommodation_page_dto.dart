//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_accommodation_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_accommodation_page_dto.g.dart';

/// LmsAccommodationPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class LmsAccommodationPageDto
    implements Built<LmsAccommodationPageDto, LmsAccommodationPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsAccommodationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsAccommodationViewDto> get items;

  @BuiltValueField(wireName: r'nextAfter')
  num? get nextAfter;

  LmsAccommodationPageDto._();

  factory LmsAccommodationPageDto(
          [void updates(LmsAccommodationPageDtoBuilder b)]) =
      _$LmsAccommodationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAccommodationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAccommodationPageDto> get serializer =>
      _$LmsAccommodationPageDtoSerializer();
}

class _$LmsAccommodationPageDtoSerializer
    implements PrimitiveSerializer<LmsAccommodationPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAccommodationPageDto,
    _$LmsAccommodationPageDto
  ];

  @override
  final String wireName = r'LmsAccommodationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAccommodationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsAccommodationPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsAccommodationViewDto)]),
    );
    yield r'nextAfter';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAccommodationPageDto object, {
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
    required LmsAccommodationPageDtoBuilder result,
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
                const FullType(LmsAccommodationPageDtoPaginationEnum),
          ) as LmsAccommodationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsAccommodationViewDto)]),
          ) as BuiltList<LmsAccommodationViewDto>;
          result.items.replace(valueDes);
          break;
        case r'nextAfter':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAccommodationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAccommodationPageDtoBuilder();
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

class LmsAccommodationPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsAccommodationPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsAccommodationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsAccommodationPageDtoPaginationEnum> get serializer =>
      _$lmsAccommodationPageDtoPaginationEnumSerializer;

  const LmsAccommodationPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsAccommodationPageDtoPaginationEnum> get values =>
      _$lmsAccommodationPageDtoPaginationEnumValues;
  static LmsAccommodationPageDtoPaginationEnum valueOf(String name) =>
      _$lmsAccommodationPageDtoPaginationEnumValueOf(name);
}
