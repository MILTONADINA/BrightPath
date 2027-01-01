//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_contribution_choice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_contribution_page_dto.g.dart';

/// LmsContributionPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextAfter]
@BuiltValue()
abstract class LmsContributionPageDto
    implements Built<LmsContributionPageDto, LmsContributionPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsContributionChoiceDto> get items;

  @BuiltValueField(wireName: r'pagination')
  LmsContributionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'nextAfter')
  String? get nextAfter;

  LmsContributionPageDto._();

  factory LmsContributionPageDto(
          [void updates(LmsContributionPageDtoBuilder b)]) =
      _$LmsContributionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsContributionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsContributionPageDto> get serializer =>
      _$LmsContributionPageDtoSerializer();
}

class _$LmsContributionPageDtoSerializer
    implements PrimitiveSerializer<LmsContributionPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsContributionPageDto,
    _$LmsContributionPageDto
  ];

  @override
  final String wireName = r'LmsContributionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsContributionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsContributionChoiceDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsContributionPageDtoPaginationEnum),
    );
    yield r'nextAfter';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsContributionPageDto object, {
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
    required LmsContributionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsContributionChoiceDto)]),
          ) as BuiltList<LmsContributionChoiceDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsContributionPageDtoPaginationEnum),
          ) as LmsContributionPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'nextAfter':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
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
  LmsContributionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsContributionPageDtoBuilder();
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

class LmsContributionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsContributionPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsContributionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsContributionPageDtoPaginationEnum> get serializer =>
      _$lmsContributionPageDtoPaginationEnumSerializer;

  const LmsContributionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsContributionPageDtoPaginationEnum> get values =>
      _$lmsContributionPageDtoPaginationEnumValues;
  static LmsContributionPageDtoPaginationEnum valueOf(String name) =>
      _$lmsContributionPageDtoPaginationEnumValueOf(name);
}
