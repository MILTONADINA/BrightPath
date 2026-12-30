//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_governed_request_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_governed_request_page_view.g.dart';

/// TvetGovernedRequestPageView
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class TvetGovernedRequestPageView
    implements
        Built<TvetGovernedRequestPageView, TvetGovernedRequestPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<TvetGovernedRequestView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  TvetGovernedRequestPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  TvetGovernedRequestPageView._();

  factory TvetGovernedRequestPageView(
          [void updates(TvetGovernedRequestPageViewBuilder b)]) =
      _$TvetGovernedRequestPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetGovernedRequestPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetGovernedRequestPageView> get serializer =>
      _$TvetGovernedRequestPageViewSerializer();
}

class _$TvetGovernedRequestPageViewSerializer
    implements PrimitiveSerializer<TvetGovernedRequestPageView> {
  @override
  final Iterable<Type> types = const [
    TvetGovernedRequestPageView,
    _$TvetGovernedRequestPageView
  ];

  @override
  final String wireName = r'TvetGovernedRequestPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetGovernedRequestPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(TvetGovernedRequestView)]),
    );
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
      specifiedType: const FullType(TvetGovernedRequestPageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetGovernedRequestPageView object, {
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
    required TvetGovernedRequestPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(TvetGovernedRequestView)]),
          ) as BuiltList<TvetGovernedRequestView>;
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
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(TvetGovernedRequestPageViewPaginationEnum),
          ) as TvetGovernedRequestPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetGovernedRequestPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetGovernedRequestPageViewBuilder();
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

class TvetGovernedRequestPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TvetGovernedRequestPageViewPaginationEnum LIVE_KEYSET =
      _$tvetGovernedRequestPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<TvetGovernedRequestPageViewPaginationEnum> get serializer =>
      _$tvetGovernedRequestPageViewPaginationEnumSerializer;

  const TvetGovernedRequestPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<TvetGovernedRequestPageViewPaginationEnum> get values =>
      _$tvetGovernedRequestPageViewPaginationEnumValues;
  static TvetGovernedRequestPageViewPaginationEnum valueOf(String name) =>
      _$tvetGovernedRequestPageViewPaginationEnumValueOf(name);
}
