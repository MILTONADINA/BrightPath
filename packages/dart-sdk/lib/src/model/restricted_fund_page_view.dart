//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/restricted_fund_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_page_view.g.dart';

/// RestrictedFundPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class RestrictedFundPageView
    implements Built<RestrictedFundPageView, RestrictedFundPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RestrictedFundPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RestrictedFundView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  RestrictedFundPageView._();

  factory RestrictedFundPageView(
          [void updates(RestrictedFundPageViewBuilder b)]) =
      _$RestrictedFundPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundPageView> get serializer =>
      _$RestrictedFundPageViewSerializer();
}

class _$RestrictedFundPageViewSerializer
    implements PrimitiveSerializer<RestrictedFundPageView> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundPageView,
    _$RestrictedFundPageView
  ];

  @override
  final String wireName = r'RestrictedFundPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RestrictedFundPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(RestrictedFundView)]),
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
    RestrictedFundPageView object, {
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
    required RestrictedFundPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RestrictedFundPageViewPaginationEnum),
          ) as RestrictedFundPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RestrictedFundView)]),
          ) as BuiltList<RestrictedFundView>;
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
  RestrictedFundPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundPageViewBuilder();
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

class RestrictedFundPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RestrictedFundPageViewPaginationEnum LIVE_KEYSET =
      _$restrictedFundPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<RestrictedFundPageViewPaginationEnum> get serializer =>
      _$restrictedFundPageViewPaginationEnumSerializer;

  const RestrictedFundPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<RestrictedFundPageViewPaginationEnum> get values =>
      _$restrictedFundPageViewPaginationEnumValues;
  static RestrictedFundPageViewPaginationEnum valueOf(String name) =>
      _$restrictedFundPageViewPaginationEnumValueOf(name);
}
