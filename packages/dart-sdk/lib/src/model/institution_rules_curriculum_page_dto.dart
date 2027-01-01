//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_rules_curriculum_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_curriculum_page_dto.g.dart';

/// InstitutionRulesCurriculumPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class InstitutionRulesCurriculumPageDto
    implements
        Built<InstitutionRulesCurriculumPageDto,
            InstitutionRulesCurriculumPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionRulesCurriculumVersionResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  InstitutionRulesCurriculumPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  InstitutionRulesCurriculumPageDto._();

  factory InstitutionRulesCurriculumPageDto(
          [void updates(InstitutionRulesCurriculumPageDtoBuilder b)]) =
      _$InstitutionRulesCurriculumPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCurriculumPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCurriculumPageDto> get serializer =>
      _$InstitutionRulesCurriculumPageDtoSerializer();
}

class _$InstitutionRulesCurriculumPageDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCurriculumPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCurriculumPageDto,
    _$InstitutionRulesCurriculumPageDto
  ];

  @override
  final String wireName = r'InstitutionRulesCurriculumPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCurriculumPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(InstitutionRulesCurriculumVersionResponseDto)]),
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
          const FullType(InstitutionRulesCurriculumPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCurriculumPageDto object, {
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
    required InstitutionRulesCurriculumPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(InstitutionRulesCurriculumVersionResponseDto)]),
          ) as BuiltList<InstitutionRulesCurriculumVersionResponseDto>;
          result.items.replace(valueDes);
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
                const FullType(InstitutionRulesCurriculumPageDtoPaginationEnum),
          ) as InstitutionRulesCurriculumPageDtoPaginationEnum;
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
  InstitutionRulesCurriculumPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCurriculumPageDtoBuilder();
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

class InstitutionRulesCurriculumPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const InstitutionRulesCurriculumPageDtoPaginationEnum LIVE_KEYSET =
      _$institutionRulesCurriculumPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<InstitutionRulesCurriculumPageDtoPaginationEnum>
      get serializer =>
          _$institutionRulesCurriculumPageDtoPaginationEnumSerializer;

  const InstitutionRulesCurriculumPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<InstitutionRulesCurriculumPageDtoPaginationEnum> get values =>
      _$institutionRulesCurriculumPageDtoPaginationEnumValues;
  static InstitutionRulesCurriculumPageDtoPaginationEnum valueOf(String name) =>
      _$institutionRulesCurriculumPageDtoPaginationEnumValueOf(name);
}
