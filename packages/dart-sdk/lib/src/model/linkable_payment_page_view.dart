//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/linkable_payment_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'linkable_payment_page_view.g.dart';

/// LinkablePaymentPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class LinkablePaymentPageView
    implements Built<LinkablePaymentPageView, LinkablePaymentPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LinkablePaymentPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<LinkablePaymentView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  LinkablePaymentPageView._();

  factory LinkablePaymentPageView(
          [void updates(LinkablePaymentPageViewBuilder b)]) =
      _$LinkablePaymentPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LinkablePaymentPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LinkablePaymentPageView> get serializer =>
      _$LinkablePaymentPageViewSerializer();
}

class _$LinkablePaymentPageViewSerializer
    implements PrimitiveSerializer<LinkablePaymentPageView> {
  @override
  final Iterable<Type> types = const [
    LinkablePaymentPageView,
    _$LinkablePaymentPageView
  ];

  @override
  final String wireName = r'LinkablePaymentPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LinkablePaymentPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LinkablePaymentPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(LinkablePaymentView)]),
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
    LinkablePaymentPageView object, {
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
    required LinkablePaymentPageViewBuilder result,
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
                const FullType(LinkablePaymentPageViewPaginationEnum),
          ) as LinkablePaymentPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LinkablePaymentView)]),
          ) as BuiltList<LinkablePaymentView>;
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
  LinkablePaymentPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LinkablePaymentPageViewBuilder();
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

class LinkablePaymentPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LinkablePaymentPageViewPaginationEnum LIVE_KEYSET =
      _$linkablePaymentPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<LinkablePaymentPageViewPaginationEnum> get serializer =>
      _$linkablePaymentPageViewPaginationEnumSerializer;

  const LinkablePaymentPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<LinkablePaymentPageViewPaginationEnum> get values =>
      _$linkablePaymentPageViewPaginationEnumValues;
  static LinkablePaymentPageViewPaginationEnum valueOf(String name) =>
      _$linkablePaymentPageViewPaginationEnumValueOf(name);
}
