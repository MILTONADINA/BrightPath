//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_media_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_media_page_dto.g.dart';

/// LmsMediaPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class LmsMediaPageDto
    implements Built<LmsMediaPageDto, LmsMediaPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsMediaPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsMediaViewDto> get items;

  @BuiltValueField(wireName: r'nextAfter')
  num? get nextAfter;

  LmsMediaPageDto._();

  factory LmsMediaPageDto([void updates(LmsMediaPageDtoBuilder b)]) =
      _$LmsMediaPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMediaPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMediaPageDto> get serializer =>
      _$LmsMediaPageDtoSerializer();
}

class _$LmsMediaPageDtoSerializer
    implements PrimitiveSerializer<LmsMediaPageDto> {
  @override
  final Iterable<Type> types = const [LmsMediaPageDto, _$LmsMediaPageDto];

  @override
  final String wireName = r'LmsMediaPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMediaPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsMediaPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(LmsMediaViewDto)]),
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
    LmsMediaPageDto object, {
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
    required LmsMediaPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsMediaPageDtoPaginationEnum),
          ) as LmsMediaPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsMediaViewDto)]),
          ) as BuiltList<LmsMediaViewDto>;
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
  LmsMediaPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMediaPageDtoBuilder();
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

class LmsMediaPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsMediaPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsMediaPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsMediaPageDtoPaginationEnum> get serializer =>
      _$lmsMediaPageDtoPaginationEnumSerializer;

  const LmsMediaPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsMediaPageDtoPaginationEnum> get values =>
      _$lmsMediaPageDtoPaginationEnumValues;
  static LmsMediaPageDtoPaginationEnum valueOf(String name) =>
      _$lmsMediaPageDtoPaginationEnumValueOf(name);
}
