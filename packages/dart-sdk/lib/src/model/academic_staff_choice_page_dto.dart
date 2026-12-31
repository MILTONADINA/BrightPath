//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_staff_choice_dto.dart';
import 'package:brightpath_api/src/model/academic_setup_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_staff_choice_page_dto.g.dart';

/// AcademicStaffChoicePageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AcademicStaffChoicePageDto
    implements
        Built<AcademicStaffChoicePageDto, AcademicStaffChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AcademicStaffChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AcademicStaffChoiceDto> get data;

  @BuiltValueField(wireName: r'meta')
  AcademicSetupPageMetaDto get meta;

  AcademicStaffChoicePageDto._();

  factory AcademicStaffChoicePageDto(
          [void updates(AcademicStaffChoicePageDtoBuilder b)]) =
      _$AcademicStaffChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStaffChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStaffChoicePageDto> get serializer =>
      _$AcademicStaffChoicePageDtoSerializer();
}

class _$AcademicStaffChoicePageDtoSerializer
    implements PrimitiveSerializer<AcademicStaffChoicePageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStaffChoicePageDto,
    _$AcademicStaffChoicePageDto
  ];

  @override
  final String wireName = r'AcademicStaffChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStaffChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AcademicStaffChoicePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AcademicStaffChoiceDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AcademicSetupPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStaffChoicePageDto object, {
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
    required AcademicStaffChoicePageDtoBuilder result,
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
                const FullType(AcademicStaffChoicePageDtoPaginationEnum),
          ) as AcademicStaffChoicePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AcademicStaffChoiceDto)]),
          ) as BuiltList<AcademicStaffChoiceDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AcademicSetupPageMetaDto),
          ) as AcademicSetupPageMetaDto;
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
  AcademicStaffChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStaffChoicePageDtoBuilder();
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

class AcademicStaffChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicStaffChoicePageDtoPaginationEnum LIVE_KEYSET =
      _$academicStaffChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicStaffChoicePageDtoPaginationEnum> get serializer =>
      _$academicStaffChoicePageDtoPaginationEnumSerializer;

  const AcademicStaffChoicePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AcademicStaffChoicePageDtoPaginationEnum> get values =>
      _$academicStaffChoicePageDtoPaginationEnumValues;
  static AcademicStaffChoicePageDtoPaginationEnum valueOf(String name) =>
      _$academicStaffChoicePageDtoPaginationEnumValueOf(name);
}
