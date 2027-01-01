//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assessment_definition_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_definition_list_page_dto.g.dart';

/// AssessmentDefinitionListPageDto
///
/// Properties:
/// * [items]
/// * [hasMore]
/// * [nextCursor] - Definition id (list) or version number (history) of the last item; null on the last page
/// * [pagination]
@BuiltValue()
abstract class AssessmentDefinitionListPageDto
    implements
        Built<AssessmentDefinitionListPageDto,
            AssessmentDefinitionListPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<AssessmentDefinitionVersionDto> get items;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  /// Definition id (list) or version number (history) of the last item; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  AssessmentDefinitionListPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  AssessmentDefinitionListPageDto._();

  factory AssessmentDefinitionListPageDto(
          [void updates(AssessmentDefinitionListPageDtoBuilder b)]) =
      _$AssessmentDefinitionListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentDefinitionListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentDefinitionListPageDto> get serializer =>
      _$AssessmentDefinitionListPageDtoSerializer();
}

class _$AssessmentDefinitionListPageDtoSerializer
    implements PrimitiveSerializer<AssessmentDefinitionListPageDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentDefinitionListPageDto,
    _$AssessmentDefinitionListPageDto
  ];

  @override
  final String wireName = r'AssessmentDefinitionListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentDefinitionListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(AssessmentDefinitionVersionDto)]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(AssessmentDefinitionListPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentDefinitionListPageDto object, {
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
    required AssessmentDefinitionListPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AssessmentDefinitionVersionDto)]),
          ) as BuiltList<AssessmentDefinitionVersionDto>;
          result.items.replace(valueDes);
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AssessmentDefinitionListPageDtoPaginationEnum),
          ) as AssessmentDefinitionListPageDtoPaginationEnum;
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
  AssessmentDefinitionListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentDefinitionListPageDtoBuilder();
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

class AssessmentDefinitionListPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AssessmentDefinitionListPageDtoPaginationEnum LIVE_KEYSET =
      _$assessmentDefinitionListPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AssessmentDefinitionListPageDtoPaginationEnum>
      get serializer =>
          _$assessmentDefinitionListPageDtoPaginationEnumSerializer;

  const AssessmentDefinitionListPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<AssessmentDefinitionListPageDtoPaginationEnum> get values =>
      _$assessmentDefinitionListPageDtoPaginationEnumValues;
  static AssessmentDefinitionListPageDtoPaginationEnum valueOf(String name) =>
      _$assessmentDefinitionListPageDtoPaginationEnumValueOf(name);
}
