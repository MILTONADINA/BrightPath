//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tenancy_lifecycle_slug_claim_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_slug_claims_dto.g.dart';

/// OwnerSlugClaimsDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class OwnerSlugClaimsDto
    implements Built<OwnerSlugClaimsDto, OwnerSlugClaimsDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  OwnerSlugClaimsDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<TenancyLifecycleSlugClaimResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  OwnerSlugClaimsDto._();

  factory OwnerSlugClaimsDto([void updates(OwnerSlugClaimsDtoBuilder b)]) =
      _$OwnerSlugClaimsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerSlugClaimsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerSlugClaimsDto> get serializer =>
      _$OwnerSlugClaimsDtoSerializer();
}

class _$OwnerSlugClaimsDtoSerializer
    implements PrimitiveSerializer<OwnerSlugClaimsDto> {
  @override
  final Iterable<Type> types = const [OwnerSlugClaimsDto, _$OwnerSlugClaimsDto];

  @override
  final String wireName = r'OwnerSlugClaimsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerSlugClaimsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(OwnerSlugClaimsDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(TenancyLifecycleSlugClaimResponseDto)]),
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
    OwnerSlugClaimsDto object, {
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
    required OwnerSlugClaimsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(OwnerSlugClaimsDtoPaginationEnum),
          ) as OwnerSlugClaimsDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TenancyLifecycleSlugClaimResponseDto)]),
          ) as BuiltList<TenancyLifecycleSlugClaimResponseDto>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerSlugClaimsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerSlugClaimsDtoBuilder();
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

class OwnerSlugClaimsDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const OwnerSlugClaimsDtoPaginationEnum LIVE_KEYSET =
      _$ownerSlugClaimsDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<OwnerSlugClaimsDtoPaginationEnum> get serializer =>
      _$ownerSlugClaimsDtoPaginationEnumSerializer;

  const OwnerSlugClaimsDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<OwnerSlugClaimsDtoPaginationEnum> get values =>
      _$ownerSlugClaimsDtoPaginationEnumValues;
  static OwnerSlugClaimsDtoPaginationEnum valueOf(String name) =>
      _$ownerSlugClaimsDtoPaginationEnumValueOf(name);
}
