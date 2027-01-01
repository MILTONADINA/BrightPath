//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/work_order_type_draft_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_draft_page.g.dart';

/// WorkOrderTypeDraftPage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class WorkOrderTypeDraftPage
    implements Built<WorkOrderTypeDraftPage, WorkOrderTypeDraftPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<WorkOrderTypeDraftView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  WorkOrderTypeDraftPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  WorkOrderTypeDraftPage._();

  factory WorkOrderTypeDraftPage(
          [void updates(WorkOrderTypeDraftPageBuilder b)]) =
      _$WorkOrderTypeDraftPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypeDraftPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypeDraftPage> get serializer =>
      _$WorkOrderTypeDraftPageSerializer();
}

class _$WorkOrderTypeDraftPageSerializer
    implements PrimitiveSerializer<WorkOrderTypeDraftPage> {
  @override
  final Iterable<Type> types = const [
    WorkOrderTypeDraftPage,
    _$WorkOrderTypeDraftPage
  ];

  @override
  final String wireName = r'WorkOrderTypeDraftPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypeDraftPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(WorkOrderTypeDraftView)]),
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
      specifiedType: const FullType(WorkOrderTypeDraftPagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkOrderTypeDraftPage object, {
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
    required WorkOrderTypeDraftPageBuilder result,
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
                const FullType(BuiltList, [FullType(WorkOrderTypeDraftView)]),
          ) as BuiltList<WorkOrderTypeDraftView>;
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
            specifiedType: const FullType(WorkOrderTypeDraftPagePaginationEnum),
          ) as WorkOrderTypeDraftPagePaginationEnum;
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
  WorkOrderTypeDraftPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypeDraftPageBuilder();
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

class WorkOrderTypeDraftPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const WorkOrderTypeDraftPagePaginationEnum LIVE_KEYSET =
      _$workOrderTypeDraftPagePaginationEnum_LIVE_KEYSET;

  static Serializer<WorkOrderTypeDraftPagePaginationEnum> get serializer =>
      _$workOrderTypeDraftPagePaginationEnumSerializer;

  const WorkOrderTypeDraftPagePaginationEnum._(String name) : super(name);

  static BuiltSet<WorkOrderTypeDraftPagePaginationEnum> get values =>
      _$workOrderTypeDraftPagePaginationEnumValues;
  static WorkOrderTypeDraftPagePaginationEnum valueOf(String name) =>
      _$workOrderTypeDraftPagePaginationEnumValueOf(name);
}
