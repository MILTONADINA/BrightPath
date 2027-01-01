//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/active_assignment_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'active_assignment_list.g.dart';

/// ActiveAssignmentList
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class ActiveAssignmentList
    implements Built<ActiveAssignmentList, ActiveAssignmentListBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ActiveAssignmentView> get items;

  ActiveAssignmentList._();

  factory ActiveAssignmentList([void updates(ActiveAssignmentListBuilder b)]) =
      _$ActiveAssignmentList;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActiveAssignmentListBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActiveAssignmentList> get serializer =>
      _$ActiveAssignmentListSerializer();
}

class _$ActiveAssignmentListSerializer
    implements PrimitiveSerializer<ActiveAssignmentList> {
  @override
  final Iterable<Type> types = const [
    ActiveAssignmentList,
    _$ActiveAssignmentList
  ];

  @override
  final String wireName = r'ActiveAssignmentList';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActiveAssignmentList object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ActiveAssignmentView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActiveAssignmentList object, {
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
    required ActiveAssignmentListBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ActiveAssignmentView)]),
          ) as BuiltList<ActiveAssignmentView>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActiveAssignmentList deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActiveAssignmentListBuilder();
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
