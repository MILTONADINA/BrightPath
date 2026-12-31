//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/diet_limit_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'diet_limit_page_view.g.dart';

/// DietLimitPageView
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [total]
/// * [nextCursor] - Send as after for the next page; null on the last page
@BuiltValue()
abstract class DietLimitPageView
    implements Built<DietLimitPageView, DietLimitPageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<DietLimitView> get items;

  @BuiltValueField(wireName: r'pagination')
  DietLimitPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'total')
  int get total;

  /// Send as after for the next page; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  DietLimitPageView._();

  factory DietLimitPageView([void updates(DietLimitPageViewBuilder b)]) =
      _$DietLimitPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DietLimitPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DietLimitPageView> get serializer =>
      _$DietLimitPageViewSerializer();
}

class _$DietLimitPageViewSerializer
    implements PrimitiveSerializer<DietLimitPageView> {
  @override
  final Iterable<Type> types = const [DietLimitPageView, _$DietLimitPageView];

  @override
  final String wireName = r'DietLimitPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DietLimitPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(DietLimitView)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(DietLimitPageViewPaginationEnum),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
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
    DietLimitPageView object, {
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
    required DietLimitPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(DietLimitView)]),
          ) as BuiltList<DietLimitView>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DietLimitPageViewPaginationEnum),
          ) as DietLimitPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.total = valueDes;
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
  DietLimitPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DietLimitPageViewBuilder();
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

class DietLimitPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const DietLimitPageViewPaginationEnum LIVE_KEYSET =
      _$dietLimitPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<DietLimitPageViewPaginationEnum> get serializer =>
      _$dietLimitPageViewPaginationEnumSerializer;

  const DietLimitPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<DietLimitPageViewPaginationEnum> get values =>
      _$dietLimitPageViewPaginationEnumValues;
  static DietLimitPageViewPaginationEnum valueOf(String name) =>
      _$dietLimitPageViewPaginationEnumValueOf(name);
}
