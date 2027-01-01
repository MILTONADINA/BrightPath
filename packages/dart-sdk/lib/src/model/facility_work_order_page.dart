//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/facility_work_order_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'facility_work_order_page.g.dart';

/// FacilityWorkOrderPage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class FacilityWorkOrderPage
    implements Built<FacilityWorkOrderPage, FacilityWorkOrderPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<FacilityWorkOrderView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  FacilityWorkOrderPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  FacilityWorkOrderPage._();

  factory FacilityWorkOrderPage(
      [void updates(FacilityWorkOrderPageBuilder b)]) = _$FacilityWorkOrderPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FacilityWorkOrderPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FacilityWorkOrderPage> get serializer =>
      _$FacilityWorkOrderPageSerializer();
}

class _$FacilityWorkOrderPageSerializer
    implements PrimitiveSerializer<FacilityWorkOrderPage> {
  @override
  final Iterable<Type> types = const [
    FacilityWorkOrderPage,
    _$FacilityWorkOrderPage
  ];

  @override
  final String wireName = r'FacilityWorkOrderPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FacilityWorkOrderPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(FacilityWorkOrderView)]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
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
      specifiedType: const FullType(FacilityWorkOrderPagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FacilityWorkOrderPage object, {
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
    required FacilityWorkOrderPageBuilder result,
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
                const FullType(BuiltList, [FullType(FacilityWorkOrderView)]),
          ) as BuiltList<FacilityWorkOrderView>;
          result.data.replace(valueDes);
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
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
            specifiedType: const FullType(FacilityWorkOrderPagePaginationEnum),
          ) as FacilityWorkOrderPagePaginationEnum;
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
  FacilityWorkOrderPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FacilityWorkOrderPageBuilder();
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

class FacilityWorkOrderPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FacilityWorkOrderPagePaginationEnum LIVE_KEYSET =
      _$facilityWorkOrderPagePaginationEnum_LIVE_KEYSET;

  static Serializer<FacilityWorkOrderPagePaginationEnum> get serializer =>
      _$facilityWorkOrderPagePaginationEnumSerializer;

  const FacilityWorkOrderPagePaginationEnum._(String name) : super(name);

  static BuiltSet<FacilityWorkOrderPagePaginationEnum> get values =>
      _$facilityWorkOrderPagePaginationEnumValues;
  static FacilityWorkOrderPagePaginationEnum valueOf(String name) =>
      _$facilityWorkOrderPagePaginationEnumValueOf(name);
}
