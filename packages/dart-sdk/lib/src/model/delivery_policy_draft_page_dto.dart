//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/delivery_policy_draft_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'delivery_policy_draft_page_dto.g.dart';

/// DeliveryPolicyDraftPageDto
///
/// Properties:
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class DeliveryPolicyDraftPageDto
    implements
        Built<DeliveryPolicyDraftPageDto, DeliveryPolicyDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  DeliveryPolicyDraftPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<DeliveryPolicyDraftDto> get items;

  DeliveryPolicyDraftPageDto._();

  factory DeliveryPolicyDraftPageDto(
          [void updates(DeliveryPolicyDraftPageDtoBuilder b)]) =
      _$DeliveryPolicyDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DeliveryPolicyDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DeliveryPolicyDraftPageDto> get serializer =>
      _$DeliveryPolicyDraftPageDtoSerializer();
}

class _$DeliveryPolicyDraftPageDtoSerializer
    implements PrimitiveSerializer<DeliveryPolicyDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    DeliveryPolicyDraftPageDto,
    _$DeliveryPolicyDraftPageDto
  ];

  @override
  final String wireName = r'DeliveryPolicyDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DeliveryPolicyDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
      specifiedType: const FullType(DeliveryPolicyDraftPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(DeliveryPolicyDraftDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DeliveryPolicyDraftPageDto object, {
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
    required DeliveryPolicyDraftPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                const FullType(DeliveryPolicyDraftPageDtoPaginationEnum),
          ) as DeliveryPolicyDraftPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(DeliveryPolicyDraftDto)]),
          ) as BuiltList<DeliveryPolicyDraftDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DeliveryPolicyDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DeliveryPolicyDraftPageDtoBuilder();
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

class DeliveryPolicyDraftPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const DeliveryPolicyDraftPageDtoPaginationEnum LIVE_KEYSET =
      _$deliveryPolicyDraftPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<DeliveryPolicyDraftPageDtoPaginationEnum> get serializer =>
      _$deliveryPolicyDraftPageDtoPaginationEnumSerializer;

  const DeliveryPolicyDraftPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<DeliveryPolicyDraftPageDtoPaginationEnum> get values =>
      _$deliveryPolicyDraftPageDtoPaginationEnumValues;
  static DeliveryPolicyDraftPageDtoPaginationEnum valueOf(String name) =>
      _$deliveryPolicyDraftPageDtoPaginationEnumValueOf(name);
}
