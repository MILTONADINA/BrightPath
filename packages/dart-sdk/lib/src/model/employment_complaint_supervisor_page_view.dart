//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_complaint_supervisor_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_complaint_supervisor_page_view.g.dart';

/// EmploymentComplaintSupervisorPageView
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class EmploymentComplaintSupervisorPageView
    implements
        Built<
          EmploymentComplaintSupervisorPageView,
          EmploymentComplaintSupervisorPageViewBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<EmploymentComplaintSupervisorItemView> get items;

  EmploymentComplaintSupervisorPageView._();

  factory EmploymentComplaintSupervisorPageView([
    void updates(EmploymentComplaintSupervisorPageViewBuilder b),
  ]) = _$EmploymentComplaintSupervisorPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentComplaintSupervisorPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentComplaintSupervisorPageView> get serializer =>
      _$EmploymentComplaintSupervisorPageViewSerializer();
}

class _$EmploymentComplaintSupervisorPageViewSerializer
    implements PrimitiveSerializer<EmploymentComplaintSupervisorPageView> {
  @override
  final Iterable<Type> types = const [
    EmploymentComplaintSupervisorPageView,
    _$EmploymentComplaintSupervisorPageView,
  ];

  @override
  final String wireName = r'EmploymentComplaintSupervisorPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentComplaintSupervisorPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(EmploymentComplaintSupervisorItemView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentComplaintSupervisorPageView object, {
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
    required EmploymentComplaintSupervisorPageViewBuilder result,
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
                      FullType(EmploymentComplaintSupervisorItemView),
                    ]),
                  )
                  as BuiltList<EmploymentComplaintSupervisorItemView>;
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
  EmploymentComplaintSupervisorPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentComplaintSupervisorPageViewBuilder();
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
