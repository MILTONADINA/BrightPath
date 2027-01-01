//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/restricted_fund_settlement_option_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_settlement_page_view.g.dart';

/// RestrictedFundSettlementPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class RestrictedFundSettlementPageView
    implements
        Built<RestrictedFundSettlementPageView,
            RestrictedFundSettlementPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RestrictedFundSettlementPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RestrictedFundSettlementOptionView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  RestrictedFundSettlementPageView._();

  factory RestrictedFundSettlementPageView(
          [void updates(RestrictedFundSettlementPageViewBuilder b)]) =
      _$RestrictedFundSettlementPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundSettlementPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundSettlementPageView> get serializer =>
      _$RestrictedFundSettlementPageViewSerializer();
}

class _$RestrictedFundSettlementPageViewSerializer
    implements PrimitiveSerializer<RestrictedFundSettlementPageView> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundSettlementPageView,
    _$RestrictedFundSettlementPageView
  ];

  @override
  final String wireName = r'RestrictedFundSettlementPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundSettlementPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(RestrictedFundSettlementPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(RestrictedFundSettlementOptionView)]),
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
    RestrictedFundSettlementPageView object, {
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
    required RestrictedFundSettlementPageViewBuilder result,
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
                const FullType(RestrictedFundSettlementPageViewPaginationEnum),
          ) as RestrictedFundSettlementPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RestrictedFundSettlementOptionView)]),
          ) as BuiltList<RestrictedFundSettlementOptionView>;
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
  RestrictedFundSettlementPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundSettlementPageViewBuilder();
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

class RestrictedFundSettlementPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RestrictedFundSettlementPageViewPaginationEnum LIVE_KEYSET =
      _$restrictedFundSettlementPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<RestrictedFundSettlementPageViewPaginationEnum>
      get serializer =>
          _$restrictedFundSettlementPageViewPaginationEnumSerializer;

  const RestrictedFundSettlementPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RestrictedFundSettlementPageViewPaginationEnum> get values =>
      _$restrictedFundSettlementPageViewPaginationEnumValues;
  static RestrictedFundSettlementPageViewPaginationEnum valueOf(String name) =>
      _$restrictedFundSettlementPageViewPaginationEnumValueOf(name);
}
