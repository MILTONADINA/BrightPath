//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assessment_list_page_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_list_page_dto.g.dart';

/// AssessmentListPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class AssessmentListPageDto
    implements Built<AssessmentListPageDto, AssessmentListPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<BuiltMap<String, JsonObject?>> get data;

  @BuiltValueField(wireName: r'meta')
  AssessmentListPageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  AssessmentListPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  AssessmentListPageDto._();

  factory AssessmentListPageDto(
      [void updates(AssessmentListPageDtoBuilder b)]) = _$AssessmentListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentListPageDto> get serializer =>
      _$AssessmentListPageDtoSerializer();
}

class _$AssessmentListPageDtoSerializer
    implements PrimitiveSerializer<AssessmentListPageDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentListPageDto,
    _$AssessmentListPageDto
  ];

  @override
  final String wireName = r'AssessmentListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)])
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssessmentListPageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AssessmentListPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentListPageDto object, {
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
    required AssessmentListPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(
                  BuiltMap, [FullType(String), FullType.nullable(JsonObject)])
            ]),
          ) as BuiltList<BuiltMap<String, JsonObject?>>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentListPageMetaDto),
          ) as AssessmentListPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentListPageDtoPaginationEnum),
          ) as AssessmentListPageDtoPaginationEnum;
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
  AssessmentListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentListPageDtoBuilder();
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

class AssessmentListPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AssessmentListPageDtoPaginationEnum LIVE_KEYSET =
      _$assessmentListPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AssessmentListPageDtoPaginationEnum> get serializer =>
      _$assessmentListPageDtoPaginationEnumSerializer;

  const AssessmentListPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AssessmentListPageDtoPaginationEnum> get values =>
      _$assessmentListPageDtoPaginationEnumValues;
  static AssessmentListPageDtoPaginationEnum valueOf(String name) =>
      _$assessmentListPageDtoPaginationEnumValueOf(name);
}
