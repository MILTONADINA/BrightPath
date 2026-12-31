//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/plan_choice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_choice_page_dto.g.dart';

/// PlanChoicePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class PlanChoicePageDto
    implements Built<PlanChoicePageDto, PlanChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<PlanChoiceDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  PlanChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  PlanChoicePageDto._();

  factory PlanChoicePageDto([void updates(PlanChoicePageDtoBuilder b)]) =
      _$PlanChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanChoicePageDto> get serializer =>
      _$PlanChoicePageDtoSerializer();
}

class _$PlanChoicePageDtoSerializer
    implements PrimitiveSerializer<PlanChoicePageDto> {
  @override
  final Iterable<Type> types = const [PlanChoicePageDto, _$PlanChoicePageDto];

  @override
  final String wireName = r'PlanChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(PlanChoiceDto)]),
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
      specifiedType: const FullType(PlanChoicePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlanChoicePageDto object, {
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
    required PlanChoicePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(PlanChoiceDto)]),
          ) as BuiltList<PlanChoiceDto>;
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
            specifiedType: const FullType(PlanChoicePageDtoPaginationEnum),
          ) as PlanChoicePageDtoPaginationEnum;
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
  PlanChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanChoicePageDtoBuilder();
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

class PlanChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PlanChoicePageDtoPaginationEnum LIVE_KEYSET =
      _$planChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PlanChoicePageDtoPaginationEnum> get serializer =>
      _$planChoicePageDtoPaginationEnumSerializer;

  const PlanChoicePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PlanChoicePageDtoPaginationEnum> get values =>
      _$planChoicePageDtoPaginationEnumValues;
  static PlanChoicePageDtoPaginationEnum valueOf(String name) =>
      _$planChoicePageDtoPaginationEnumValueOf(name);
}
