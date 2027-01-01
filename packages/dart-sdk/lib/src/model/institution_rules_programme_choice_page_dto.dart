//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_rules_programme_choice_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_programme_choice_page_dto.g.dart';

/// InstitutionRulesProgrammeChoicePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class InstitutionRulesProgrammeChoicePageDto
    implements
        Built<InstitutionRulesProgrammeChoicePageDto,
            InstitutionRulesProgrammeChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionRulesProgrammeChoiceDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  InstitutionRulesProgrammeChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  InstitutionRulesProgrammeChoicePageDto._();

  factory InstitutionRulesProgrammeChoicePageDto(
          [void updates(InstitutionRulesProgrammeChoicePageDtoBuilder b)]) =
      _$InstitutionRulesProgrammeChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesProgrammeChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesProgrammeChoicePageDto> get serializer =>
      _$InstitutionRulesProgrammeChoicePageDtoSerializer();
}

class _$InstitutionRulesProgrammeChoicePageDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesProgrammeChoicePageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesProgrammeChoicePageDto,
    _$InstitutionRulesProgrammeChoicePageDto
  ];

  @override
  final String wireName = r'InstitutionRulesProgrammeChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesProgrammeChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(InstitutionRulesProgrammeChoiceDto)]),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(InstitutionRulesProgrammeChoicePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesProgrammeChoicePageDto object, {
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
    required InstitutionRulesProgrammeChoicePageDtoBuilder result,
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
                BuiltList, [FullType(InstitutionRulesProgrammeChoiceDto)]),
          ) as BuiltList<InstitutionRulesProgrammeChoiceDto>;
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
            specifiedType: const FullType(
                InstitutionRulesProgrammeChoicePageDtoPaginationEnum),
          ) as InstitutionRulesProgrammeChoicePageDtoPaginationEnum;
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
  InstitutionRulesProgrammeChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesProgrammeChoicePageDtoBuilder();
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

class InstitutionRulesProgrammeChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const InstitutionRulesProgrammeChoicePageDtoPaginationEnum
      LIVE_KEYSET =
      _$institutionRulesProgrammeChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<InstitutionRulesProgrammeChoicePageDtoPaginationEnum>
      get serializer =>
          _$institutionRulesProgrammeChoicePageDtoPaginationEnumSerializer;

  const InstitutionRulesProgrammeChoicePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<InstitutionRulesProgrammeChoicePageDtoPaginationEnum>
      get values =>
          _$institutionRulesProgrammeChoicePageDtoPaginationEnumValues;
  static InstitutionRulesProgrammeChoicePageDtoPaginationEnum valueOf(
          String name) =>
      _$institutionRulesProgrammeChoicePageDtoPaginationEnumValueOf(name);
}
