//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/work_order_type_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_page.g.dart';

/// WorkOrderTypePage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class WorkOrderTypePage
    implements Built<WorkOrderTypePage, WorkOrderTypePageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<WorkOrderTypeView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  WorkOrderTypePagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  WorkOrderTypePage._();

  factory WorkOrderTypePage([void updates(WorkOrderTypePageBuilder b)]) =
      _$WorkOrderTypePage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypePageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypePage> get serializer =>
      _$WorkOrderTypePageSerializer();
}

class _$WorkOrderTypePageSerializer
    implements PrimitiveSerializer<WorkOrderTypePage> {
  @override
  final Iterable<Type> types = const [WorkOrderTypePage, _$WorkOrderTypePage];

  @override
  final String wireName = r'WorkOrderTypePage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypePage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(WorkOrderTypeView)]),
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
      specifiedType: const FullType(WorkOrderTypePagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkOrderTypePage object, {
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
    required WorkOrderTypePageBuilder result,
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
                const FullType(BuiltList, [FullType(WorkOrderTypeView)]),
          ) as BuiltList<WorkOrderTypeView>;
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
            specifiedType: const FullType(WorkOrderTypePagePaginationEnum),
          ) as WorkOrderTypePagePaginationEnum;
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
  WorkOrderTypePage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypePageBuilder();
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

class WorkOrderTypePagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const WorkOrderTypePagePaginationEnum LIVE_KEYSET =
      _$workOrderTypePagePaginationEnum_LIVE_KEYSET;

  static Serializer<WorkOrderTypePagePaginationEnum> get serializer =>
      _$workOrderTypePagePaginationEnumSerializer;

  const WorkOrderTypePagePaginationEnum._(String name) : super(name);

  static BuiltSet<WorkOrderTypePagePaginationEnum> get values =>
      _$workOrderTypePagePaginationEnumValues;
  static WorkOrderTypePagePaginationEnum valueOf(String name) =>
      _$workOrderTypePagePaginationEnumValueOf(name);
}
