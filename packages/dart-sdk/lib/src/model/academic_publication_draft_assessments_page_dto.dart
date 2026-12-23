//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_publication_draft_assessment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_draft_assessments_page_dto.g.dart';

/// AcademicPublicationDraftAssessmentsPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicPublicationDraftAssessmentsPageDto
    implements
        Built<AcademicPublicationDraftAssessmentsPageDto,
            AcademicPublicationDraftAssessmentsPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicPublicationDraftAssessmentDto> get items;

  @BuiltValueField(wireName: r'pagination')
  AcademicPublicationDraftAssessmentsPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicPublicationDraftAssessmentsPageDto._();

  factory AcademicPublicationDraftAssessmentsPageDto(
          [void updates(AcademicPublicationDraftAssessmentsPageDtoBuilder b)]) =
      _$AcademicPublicationDraftAssessmentsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationDraftAssessmentsPageDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationDraftAssessmentsPageDto>
      get serializer =>
          _$AcademicPublicationDraftAssessmentsPageDtoSerializer();
}

class _$AcademicPublicationDraftAssessmentsPageDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationDraftAssessmentsPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationDraftAssessmentsPageDto,
    _$AcademicPublicationDraftAssessmentsPageDto
  ];

  @override
  final String wireName = r'AcademicPublicationDraftAssessmentsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationDraftAssessmentsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(AcademicPublicationDraftAssessmentDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          AcademicPublicationDraftAssessmentsPageDtoPaginationEnum),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationDraftAssessmentsPageDto object, {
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
    required AcademicPublicationDraftAssessmentsPageDtoBuilder result,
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
                BuiltList, [FullType(AcademicPublicationDraftAssessmentDto)]),
          ) as BuiltList<AcademicPublicationDraftAssessmentDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                AcademicPublicationDraftAssessmentsPageDtoPaginationEnum),
          ) as AcademicPublicationDraftAssessmentsPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationDraftAssessmentsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationDraftAssessmentsPageDtoBuilder();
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

class AcademicPublicationDraftAssessmentsPageDtoPaginationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicPublicationDraftAssessmentsPageDtoPaginationEnum
      LIVE_KEYSET =
      _$academicPublicationDraftAssessmentsPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicPublicationDraftAssessmentsPageDtoPaginationEnum>
      get serializer =>
          _$academicPublicationDraftAssessmentsPageDtoPaginationEnumSerializer;

  const AcademicPublicationDraftAssessmentsPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<AcademicPublicationDraftAssessmentsPageDtoPaginationEnum>
      get values =>
          _$academicPublicationDraftAssessmentsPageDtoPaginationEnumValues;
  static AcademicPublicationDraftAssessmentsPageDtoPaginationEnum valueOf(
          String name) =>
      _$academicPublicationDraftAssessmentsPageDtoPaginationEnumValueOf(name);
}
