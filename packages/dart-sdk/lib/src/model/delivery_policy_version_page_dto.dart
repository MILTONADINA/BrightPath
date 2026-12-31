//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/delivery_policy_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'delivery_policy_version_page_dto.g.dart';

/// DeliveryPolicyVersionPageDto
///
/// Properties:
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class DeliveryPolicyVersionPageDto
    implements
        Built<DeliveryPolicyVersionPageDto,
            DeliveryPolicyVersionPageDtoBuilder> {
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  DeliveryPolicyVersionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<DeliveryPolicyVersionDto> get items;

  DeliveryPolicyVersionPageDto._();

  factory DeliveryPolicyVersionPageDto(
          [void updates(DeliveryPolicyVersionPageDtoBuilder b)]) =
      _$DeliveryPolicyVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DeliveryPolicyVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DeliveryPolicyVersionPageDto> get serializer =>
      _$DeliveryPolicyVersionPageDtoSerializer();
}

class _$DeliveryPolicyVersionPageDtoSerializer
    implements PrimitiveSerializer<DeliveryPolicyVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    DeliveryPolicyVersionPageDto,
    _$DeliveryPolicyVersionPageDto
  ];

  @override
  final String wireName = r'DeliveryPolicyVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DeliveryPolicyVersionPageDto object, {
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
      specifiedType: const FullType(DeliveryPolicyVersionPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(DeliveryPolicyVersionDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DeliveryPolicyVersionPageDto object, {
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
    required DeliveryPolicyVersionPageDtoBuilder result,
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
                const FullType(DeliveryPolicyVersionPageDtoPaginationEnum),
          ) as DeliveryPolicyVersionPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(DeliveryPolicyVersionDto)]),
          ) as BuiltList<DeliveryPolicyVersionDto>;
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
  DeliveryPolicyVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DeliveryPolicyVersionPageDtoBuilder();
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

class DeliveryPolicyVersionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const DeliveryPolicyVersionPageDtoPaginationEnum LIVE_KEYSET =
      _$deliveryPolicyVersionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<DeliveryPolicyVersionPageDtoPaginationEnum>
      get serializer => _$deliveryPolicyVersionPageDtoPaginationEnumSerializer;

  const DeliveryPolicyVersionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<DeliveryPolicyVersionPageDtoPaginationEnum> get values =>
      _$deliveryPolicyVersionPageDtoPaginationEnumValues;
  static DeliveryPolicyVersionPageDtoPaginationEnum valueOf(String name) =>
      _$deliveryPolicyVersionPageDtoPaginationEnumValueOf(name);
}
