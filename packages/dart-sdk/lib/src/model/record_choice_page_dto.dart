//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_choice_page_meta_dto.dart';
import 'package:brightpath_api/src/model/record_choice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_choice_page_dto.g.dart';

/// RecordChoicePageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class RecordChoicePageDto
    implements Built<RecordChoicePageDto, RecordChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RecordChoiceDto> get data;

  @BuiltValueField(wireName: r'meta')
  RecordChoicePageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  RecordChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  RecordChoicePageDto._();

  factory RecordChoicePageDto([void updates(RecordChoicePageDtoBuilder b)]) =
      _$RecordChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordChoicePageDto> get serializer =>
      _$RecordChoicePageDtoSerializer();
}

class _$RecordChoicePageDtoSerializer
    implements PrimitiveSerializer<RecordChoicePageDto> {
  @override
  final Iterable<Type> types = const [
    RecordChoicePageDto,
    _$RecordChoicePageDto
  ];

  @override
  final String wireName = r'RecordChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(RecordChoiceDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(RecordChoicePageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RecordChoicePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordChoicePageDto object, {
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
    required RecordChoicePageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(RecordChoiceDto)]),
          ) as BuiltList<RecordChoiceDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RecordChoicePageMetaDto),
          ) as RecordChoicePageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RecordChoicePageDtoPaginationEnum),
          ) as RecordChoicePageDtoPaginationEnum;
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
  RecordChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordChoicePageDtoBuilder();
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

class RecordChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecordChoicePageDtoPaginationEnum LIVE_KEYSET =
      _$recordChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecordChoicePageDtoPaginationEnum> get serializer =>
      _$recordChoicePageDtoPaginationEnumSerializer;

  const RecordChoicePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RecordChoicePageDtoPaginationEnum> get values =>
      _$recordChoicePageDtoPaginationEnumValues;
  static RecordChoicePageDtoPaginationEnum valueOf(String name) =>
      _$recordChoicePageDtoPaginationEnumValueOf(name);
}
