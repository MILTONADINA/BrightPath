//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenancy_lifecycle_domain_claim_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_domain_claims_dto.g.dart';

/// OwnerDomainClaimsDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class OwnerDomainClaimsDto
    implements Built<OwnerDomainClaimsDto, OwnerDomainClaimsDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  OwnerDomainClaimsDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<TenancyLifecycleDomainClaimResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  OwnerDomainClaimsDto._();

  factory OwnerDomainClaimsDto([void updates(OwnerDomainClaimsDtoBuilder b)]) =
      _$OwnerDomainClaimsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerDomainClaimsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerDomainClaimsDto> get serializer =>
      _$OwnerDomainClaimsDtoSerializer();
}

class _$OwnerDomainClaimsDtoSerializer
    implements PrimitiveSerializer<OwnerDomainClaimsDto> {
  @override
  final Iterable<Type> types = const [
    OwnerDomainClaimsDto,
    _$OwnerDomainClaimsDto
  ];

  @override
  final String wireName = r'OwnerDomainClaimsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerDomainClaimsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(OwnerDomainClaimsDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(TenancyLifecycleDomainClaimResponseDto)]),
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
    OwnerDomainClaimsDto object, {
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
    required OwnerDomainClaimsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(OwnerDomainClaimsDtoPaginationEnum),
          ) as OwnerDomainClaimsDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TenancyLifecycleDomainClaimResponseDto)]),
          ) as BuiltList<TenancyLifecycleDomainClaimResponseDto>;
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
  OwnerDomainClaimsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerDomainClaimsDtoBuilder();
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

class OwnerDomainClaimsDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const OwnerDomainClaimsDtoPaginationEnum LIVE_KEYSET =
      _$ownerDomainClaimsDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<OwnerDomainClaimsDtoPaginationEnum> get serializer =>
      _$ownerDomainClaimsDtoPaginationEnumSerializer;

  const OwnerDomainClaimsDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<OwnerDomainClaimsDtoPaginationEnum> get values =>
      _$ownerDomainClaimsDtoPaginationEnumValues;
  static OwnerDomainClaimsDtoPaginationEnum valueOf(String name) =>
      _$ownerDomainClaimsDtoPaginationEnumValueOf(name);
}
