//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/option_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/option_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'option_page_dto.g.dart';

/// OptionPageDto
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [meta]
@BuiltValue()
abstract class OptionPageDto
    implements Built<OptionPageDto, OptionPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<OptionRowDto> get data;

  @BuiltValueField(wireName: r'pagination')
  OptionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'meta')
  OptionPageMetaDto get meta;

  OptionPageDto._();

  factory OptionPageDto([void updates(OptionPageDtoBuilder b)]) =
      _$OptionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OptionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OptionPageDto> get serializer =>
      _$OptionPageDtoSerializer();
}

class _$OptionPageDtoSerializer implements PrimitiveSerializer<OptionPageDto> {
  @override
  final Iterable<Type> types = const [OptionPageDto, _$OptionPageDto];

  @override
  final String wireName = r'OptionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OptionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(OptionRowDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(OptionPageDtoPaginationEnum),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(OptionPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OptionPageDto object, {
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
    required OptionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(OptionRowDto)]),
          ) as BuiltList<OptionRowDto>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(OptionPageDtoPaginationEnum),
          ) as OptionPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(OptionPageMetaDto),
          ) as OptionPageMetaDto;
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
  OptionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OptionPageDtoBuilder();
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

class OptionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const OptionPageDtoPaginationEnum LIVE_KEYSET =
      _$optionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<OptionPageDtoPaginationEnum> get serializer =>
      _$optionPageDtoPaginationEnumSerializer;

  const OptionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<OptionPageDtoPaginationEnum> get values =>
      _$optionPageDtoPaginationEnumValues;
  static OptionPageDtoPaginationEnum valueOf(String name) =>
      _$optionPageDtoPaginationEnumValueOf(name);
}
