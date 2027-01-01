//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/school_institution_type_meta_dto.dart';
import 'package:brightpath_api/src/model/school_institution_type_item_dto.dart';
import 'package:brightpath_api/src/model/school_institution_type_choice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_institution_type_page_dto.g.dart';

/// SchoolInstitutionTypePageDto
///
/// Properties:
/// * [institutionTypes]
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class SchoolInstitutionTypePageDto
    implements
        Built<SchoolInstitutionTypePageDto,
            SchoolInstitutionTypePageDtoBuilder> {
  @BuiltValueField(wireName: r'institution_types')
  BuiltList<SchoolInstitutionTypeChoiceDto> get institutionTypes;

  @BuiltValueField(wireName: r'data')
  BuiltList<SchoolInstitutionTypeItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  SchoolInstitutionTypeMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  SchoolInstitutionTypePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  SchoolInstitutionTypePageDto._();

  factory SchoolInstitutionTypePageDto(
          [void updates(SchoolInstitutionTypePageDtoBuilder b)]) =
      _$SchoolInstitutionTypePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolInstitutionTypePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolInstitutionTypePageDto> get serializer =>
      _$SchoolInstitutionTypePageDtoSerializer();
}

class _$SchoolInstitutionTypePageDtoSerializer
    implements PrimitiveSerializer<SchoolInstitutionTypePageDto> {
  @override
  final Iterable<Type> types = const [
    SchoolInstitutionTypePageDto,
    _$SchoolInstitutionTypePageDto
  ];

  @override
  final String wireName = r'SchoolInstitutionTypePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolInstitutionTypePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'institution_types';
    yield serializers.serialize(
      object.institutionTypes,
      specifiedType:
          const FullType(BuiltList, [FullType(SchoolInstitutionTypeChoiceDto)]),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SchoolInstitutionTypeItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(SchoolInstitutionTypeMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SchoolInstitutionTypePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolInstitutionTypePageDto object, {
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
    required SchoolInstitutionTypePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'institution_types':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(SchoolInstitutionTypeChoiceDto)]),
          ) as BuiltList<SchoolInstitutionTypeChoiceDto>;
          result.institutionTypes.replace(valueDes);
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(SchoolInstitutionTypeItemDto)]),
          ) as BuiltList<SchoolInstitutionTypeItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolInstitutionTypeMetaDto),
          ) as SchoolInstitutionTypeMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SchoolInstitutionTypePageDtoPaginationEnum),
          ) as SchoolInstitutionTypePageDtoPaginationEnum;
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
  SchoolInstitutionTypePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolInstitutionTypePageDtoBuilder();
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

class SchoolInstitutionTypePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SchoolInstitutionTypePageDtoPaginationEnum LIVE_KEYSET =
      _$schoolInstitutionTypePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<SchoolInstitutionTypePageDtoPaginationEnum>
      get serializer => _$schoolInstitutionTypePageDtoPaginationEnumSerializer;

  const SchoolInstitutionTypePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<SchoolInstitutionTypePageDtoPaginationEnum> get values =>
      _$schoolInstitutionTypePageDtoPaginationEnumValues;
  static SchoolInstitutionTypePageDtoPaginationEnum valueOf(String name) =>
      _$schoolInstitutionTypePageDtoPaginationEnumValueOf(name);
}
