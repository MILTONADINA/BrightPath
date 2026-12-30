//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/security_lockout_event_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_lockouts_page_dto.g.dart';

/// SecurityLockoutsPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [data]
/// * [page] - Always 1: pages are reached through next_cursor
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [limit]
/// * [hasMore]
@BuiltValue()
abstract class SecurityLockoutsPageDto
    implements Built<SecurityLockoutsPageDto, SecurityLockoutsPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  SecurityLockoutsPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<SecurityLockoutEventDto> get data;

  /// Always 1: pages are reached through next_cursor
  @Deprecated('page has been deprecated')
  @BuiltValueField(wireName: r'page')
  num get page;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  SecurityLockoutsPageDto._();

  factory SecurityLockoutsPageDto(
          [void updates(SecurityLockoutsPageDtoBuilder b)]) =
      _$SecurityLockoutsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityLockoutsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityLockoutsPageDto> get serializer =>
      _$SecurityLockoutsPageDtoSerializer();
}

class _$SecurityLockoutsPageDtoSerializer
    implements PrimitiveSerializer<SecurityLockoutsPageDto> {
  @override
  final Iterable<Type> types = const [
    SecurityLockoutsPageDto,
    _$SecurityLockoutsPageDto
  ];

  @override
  final String wireName = r'SecurityLockoutsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityLockoutsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SecurityLockoutsPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SecurityLockoutEventDto)]),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityLockoutsPageDto object, {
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
    required SecurityLockoutsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SecurityLockoutsPageDtoPaginationEnum),
          ) as SecurityLockoutsPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SecurityLockoutEventDto)]),
          ) as BuiltList<SecurityLockoutEventDto>;
          result.data.replace(valueDes);
          break;
        case r'page':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.page = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityLockoutsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityLockoutsPageDtoBuilder();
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

class SecurityLockoutsPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SecurityLockoutsPageDtoPaginationEnum LIVE_KEYSET =
      _$securityLockoutsPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<SecurityLockoutsPageDtoPaginationEnum> get serializer =>
      _$securityLockoutsPageDtoPaginationEnumSerializer;

  const SecurityLockoutsPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<SecurityLockoutsPageDtoPaginationEnum> get values =>
      _$securityLockoutsPageDtoPaginationEnumValues;
  static SecurityLockoutsPageDtoPaginationEnum valueOf(String name) =>
      _$securityLockoutsPageDtoPaginationEnumValueOf(name);
}
