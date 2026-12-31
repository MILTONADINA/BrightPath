//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/plan_instance_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_instance_page_dto.g.dart';

/// PlanInstancePageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class PlanInstancePageDto
    implements Built<PlanInstancePageDto, PlanInstancePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PlanInstancePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<PlanInstanceDto> get items;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  PlanInstancePageDto._();

  factory PlanInstancePageDto([void updates(PlanInstancePageDtoBuilder b)]) =
      _$PlanInstancePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanInstancePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanInstancePageDto> get serializer =>
      _$PlanInstancePageDtoSerializer();
}

class _$PlanInstancePageDtoSerializer
    implements PrimitiveSerializer<PlanInstancePageDto> {
  @override
  final Iterable<Type> types = const [
    PlanInstancePageDto,
    _$PlanInstancePageDto
  ];

  @override
  final String wireName = r'PlanInstancePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanInstancePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PlanInstancePageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(PlanInstanceDto)]),
    );
    yield r'next_after';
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
    PlanInstancePageDto object, {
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
    required PlanInstancePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PlanInstancePageDtoPaginationEnum),
          ) as PlanInstancePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PlanInstanceDto)]),
          ) as BuiltList<PlanInstanceDto>;
          result.items.replace(valueDes);
          break;
        case r'next_after':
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
  PlanInstancePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanInstancePageDtoBuilder();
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

class PlanInstancePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PlanInstancePageDtoPaginationEnum LIVE_KEYSET =
      _$planInstancePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PlanInstancePageDtoPaginationEnum> get serializer =>
      _$planInstancePageDtoPaginationEnumSerializer;

  const PlanInstancePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PlanInstancePageDtoPaginationEnum> get values =>
      _$planInstancePageDtoPaginationEnumValues;
  static PlanInstancePageDtoPaginationEnum valueOf(String name) =>
      _$planInstancePageDtoPaginationEnumValueOf(name);
}
