//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/supervisor_conflict_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supervisor_conflict_list_view.g.dart';

/// SupervisorConflictListView
///
/// Properties:
/// * [data]
@BuiltValue()
abstract class SupervisorConflictListView
    implements
        Built<SupervisorConflictListView, SupervisorConflictListViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SupervisorConflictView> get data;

  SupervisorConflictListView._();

  factory SupervisorConflictListView(
          [void updates(SupervisorConflictListViewBuilder b)]) =
      _$SupervisorConflictListView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupervisorConflictListViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupervisorConflictListView> get serializer =>
      _$SupervisorConflictListViewSerializer();
}

class _$SupervisorConflictListViewSerializer
    implements PrimitiveSerializer<SupervisorConflictListView> {
  @override
  final Iterable<Type> types = const [
    SupervisorConflictListView,
    _$SupervisorConflictListView
  ];

  @override
  final String wireName = r'SupervisorConflictListView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupervisorConflictListView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SupervisorConflictView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupervisorConflictListView object, {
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
    required SupervisorConflictListViewBuilder result,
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
                const FullType(BuiltList, [FullType(SupervisorConflictView)]),
          ) as BuiltList<SupervisorConflictView>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupervisorConflictListView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupervisorConflictListViewBuilder();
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
