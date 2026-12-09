//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_aggregate_cell_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_learner_status_aggregate_view.g.dart';

/// ConductLearnerStatusAggregateView
///
/// Properties:
/// * [organizationId]
/// * [cells]
@BuiltValue()
abstract class ConductLearnerStatusAggregateView
    implements
        Built<
          ConductLearnerStatusAggregateView,
          ConductLearnerStatusAggregateViewBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'cells')
  BuiltList<ConductAggregateCellView> get cells;

  ConductLearnerStatusAggregateView._();

  factory ConductLearnerStatusAggregateView([
    void updates(ConductLearnerStatusAggregateViewBuilder b),
  ]) = _$ConductLearnerStatusAggregateView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductLearnerStatusAggregateViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductLearnerStatusAggregateView> get serializer =>
      _$ConductLearnerStatusAggregateViewSerializer();
}

class _$ConductLearnerStatusAggregateViewSerializer
    implements PrimitiveSerializer<ConductLearnerStatusAggregateView> {
  @override
  final Iterable<Type> types = const [
    ConductLearnerStatusAggregateView,
    _$ConductLearnerStatusAggregateView,
  ];

  @override
  final String wireName = r'ConductLearnerStatusAggregateView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductLearnerStatusAggregateView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'cells';
    yield serializers.serialize(
      object.cells,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductAggregateCellView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductLearnerStatusAggregateView object, {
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
    required ConductLearnerStatusAggregateViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'cells':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductAggregateCellView),
                    ]),
                  )
                  as BuiltList<ConductAggregateCellView>;
          result.cells.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductLearnerStatusAggregateView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductLearnerStatusAggregateViewBuilder();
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
