//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_exit_work_item_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_exit_work_item_page_view.g.dart';

/// EmploymentExitWorkItemPageView
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class EmploymentExitWorkItemPageView
    implements
        Built<
          EmploymentExitWorkItemPageView,
          EmploymentExitWorkItemPageViewBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<EmploymentExitWorkItemView> get items;

  EmploymentExitWorkItemPageView._();

  factory EmploymentExitWorkItemPageView([
    void updates(EmploymentExitWorkItemPageViewBuilder b),
  ]) = _$EmploymentExitWorkItemPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentExitWorkItemPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentExitWorkItemPageView> get serializer =>
      _$EmploymentExitWorkItemPageViewSerializer();
}

class _$EmploymentExitWorkItemPageViewSerializer
    implements PrimitiveSerializer<EmploymentExitWorkItemPageView> {
  @override
  final Iterable<Type> types = const [
    EmploymentExitWorkItemPageView,
    _$EmploymentExitWorkItemPageView,
  ];

  @override
  final String wireName = r'EmploymentExitWorkItemPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentExitWorkItemPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(EmploymentExitWorkItemView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentExitWorkItemPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentExitWorkItemPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EmploymentExitWorkItemView),
                    ]),
                  )
                  as BuiltList<EmploymentExitWorkItemView>;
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
  EmploymentExitWorkItemPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentExitWorkItemPageViewBuilder();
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
