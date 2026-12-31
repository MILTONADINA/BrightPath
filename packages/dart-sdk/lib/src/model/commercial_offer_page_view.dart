//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/commercial_offer_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commercial_offer_page_view.g.dart';

/// CommercialOfferPageView
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class CommercialOfferPageView
    implements Built<CommercialOfferPageView, CommercialOfferPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  CommercialOfferPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommercialOfferView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  CommercialOfferPageView._();

  factory CommercialOfferPageView(
          [void updates(CommercialOfferPageViewBuilder b)]) =
      _$CommercialOfferPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommercialOfferPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommercialOfferPageView> get serializer =>
      _$CommercialOfferPageViewSerializer();
}

class _$CommercialOfferPageViewSerializer
    implements PrimitiveSerializer<CommercialOfferPageView> {
  @override
  final Iterable<Type> types = const [
    CommercialOfferPageView,
    _$CommercialOfferPageView
  ];

  @override
  final String wireName = r'CommercialOfferPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommercialOfferPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CommercialOfferPageViewPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(CommercialOfferView)]),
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
    CommercialOfferPageView object, {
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
    required CommercialOfferPageViewBuilder result,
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
                const FullType(CommercialOfferPageViewPaginationEnum),
          ) as CommercialOfferPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CommercialOfferView)]),
          ) as BuiltList<CommercialOfferView>;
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
  CommercialOfferPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommercialOfferPageViewBuilder();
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

class CommercialOfferPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommercialOfferPageViewPaginationEnum LIVE_KEYSET =
      _$commercialOfferPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<CommercialOfferPageViewPaginationEnum> get serializer =>
      _$commercialOfferPageViewPaginationEnumSerializer;

  const CommercialOfferPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<CommercialOfferPageViewPaginationEnum> get values =>
      _$commercialOfferPageViewPaginationEnumValues;
  static CommercialOfferPageViewPaginationEnum valueOf(String name) =>
      _$commercialOfferPageViewPaginationEnumValueOf(name);
}
