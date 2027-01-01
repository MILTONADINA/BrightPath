//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/restricted_fund_allocation_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_history_page.g.dart';

/// RestrictedFundHistoryPage
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class RestrictedFundHistoryPage
    implements
        Built<RestrictedFundHistoryPage, RestrictedFundHistoryPageBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RestrictedFundHistoryPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RestrictedFundAllocationView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  RestrictedFundHistoryPage._();

  factory RestrictedFundHistoryPage(
          [void updates(RestrictedFundHistoryPageBuilder b)]) =
      _$RestrictedFundHistoryPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundHistoryPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundHistoryPage> get serializer =>
      _$RestrictedFundHistoryPageSerializer();
}

class _$RestrictedFundHistoryPageSerializer
    implements PrimitiveSerializer<RestrictedFundHistoryPage> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundHistoryPage,
    _$RestrictedFundHistoryPage
  ];

  @override
  final String wireName = r'RestrictedFundHistoryPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundHistoryPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RestrictedFundHistoryPagePaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RestrictedFundAllocationView)]),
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
    RestrictedFundHistoryPage object, {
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
    required RestrictedFundHistoryPageBuilder result,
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
                const FullType(RestrictedFundHistoryPagePaginationEnum),
          ) as RestrictedFundHistoryPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RestrictedFundAllocationView)]),
          ) as BuiltList<RestrictedFundAllocationView>;
          result.data.replace(valueDes);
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
  RestrictedFundHistoryPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundHistoryPageBuilder();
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

class RestrictedFundHistoryPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RestrictedFundHistoryPagePaginationEnum LIVE_KEYSET =
      _$restrictedFundHistoryPagePaginationEnum_LIVE_KEYSET;

  static Serializer<RestrictedFundHistoryPagePaginationEnum> get serializer =>
      _$restrictedFundHistoryPagePaginationEnumSerializer;

  const RestrictedFundHistoryPagePaginationEnum._(String name) : super(name);

  static BuiltSet<RestrictedFundHistoryPagePaginationEnum> get values =>
      _$restrictedFundHistoryPagePaginationEnumValues;
  static RestrictedFundHistoryPagePaginationEnum valueOf(String name) =>
      _$restrictedFundHistoryPagePaginationEnumValueOf(name);
}
