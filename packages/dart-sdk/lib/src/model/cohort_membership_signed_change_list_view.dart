//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_membership_signed_change_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_membership_signed_change_list_view.g.dart';

/// CohortMembershipSignedChangeListView
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class CohortMembershipSignedChangeListView
    implements
        Built<CohortMembershipSignedChangeListView,
            CohortMembershipSignedChangeListViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CohortMembershipSignedChangeView> get items;

  CohortMembershipSignedChangeListView._();

  factory CohortMembershipSignedChangeListView(
          [void updates(CohortMembershipSignedChangeListViewBuilder b)]) =
      _$CohortMembershipSignedChangeListView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortMembershipSignedChangeListViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortMembershipSignedChangeListView> get serializer =>
      _$CohortMembershipSignedChangeListViewSerializer();
}

class _$CohortMembershipSignedChangeListViewSerializer
    implements PrimitiveSerializer<CohortMembershipSignedChangeListView> {
  @override
  final Iterable<Type> types = const [
    CohortMembershipSignedChangeListView,
    _$CohortMembershipSignedChangeListView
  ];

  @override
  final String wireName = r'CohortMembershipSignedChangeListView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortMembershipSignedChangeListView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(CohortMembershipSignedChangeView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortMembershipSignedChangeListView object, {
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
    required CohortMembershipSignedChangeListViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CohortMembershipSignedChangeView)]),
          ) as BuiltList<CohortMembershipSignedChangeView>;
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
  CohortMembershipSignedChangeListView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortMembershipSignedChangeListViewBuilder();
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
