//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/plan_entitlement_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_entitlement_page_dto.g.dart';

/// PlanEntitlementPageDto
///
/// Properties:
/// * [operatorId]
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class PlanEntitlementPageDto
    implements Built<PlanEntitlementPageDto, PlanEntitlementPageDtoBuilder> {
  @BuiltValueField(wireName: r'operator_id')
  String get operatorId;

  @BuiltValueField(wireName: r'items')
  BuiltList<PlanEntitlementVersionDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  PlanEntitlementPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  PlanEntitlementPageDto._();

  factory PlanEntitlementPageDto(
          [void updates(PlanEntitlementPageDtoBuilder b)]) =
      _$PlanEntitlementPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanEntitlementPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanEntitlementPageDto> get serializer =>
      _$PlanEntitlementPageDtoSerializer();
}

class _$PlanEntitlementPageDtoSerializer
    implements PrimitiveSerializer<PlanEntitlementPageDto> {
  @override
  final Iterable<Type> types = const [
    PlanEntitlementPageDto,
    _$PlanEntitlementPageDto
  ];

  @override
  final String wireName = r'PlanEntitlementPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanEntitlementPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operator_id';
    yield serializers.serialize(
      object.operatorId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(PlanEntitlementVersionDto)]),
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
      specifiedType: const FullType(PlanEntitlementPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlanEntitlementPageDto object, {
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
    required PlanEntitlementPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operator_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.operatorId = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(PlanEntitlementVersionDto)]),
          ) as BuiltList<PlanEntitlementVersionDto>;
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
            specifiedType: const FullType(PlanEntitlementPageDtoPaginationEnum),
          ) as PlanEntitlementPageDtoPaginationEnum;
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
  PlanEntitlementPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanEntitlementPageDtoBuilder();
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

class PlanEntitlementPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PlanEntitlementPageDtoPaginationEnum LIVE_KEYSET =
      _$planEntitlementPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PlanEntitlementPageDtoPaginationEnum> get serializer =>
      _$planEntitlementPageDtoPaginationEnumSerializer;

  const PlanEntitlementPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PlanEntitlementPageDtoPaginationEnum> get values =>
      _$planEntitlementPageDtoPaginationEnumValues;
  static PlanEntitlementPageDtoPaginationEnum valueOf(String name) =>
      _$planEntitlementPageDtoPaginationEnumValueOf(name);
}
