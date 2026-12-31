//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/work_order_type_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_published.g.dart';

/// WorkOrderTypePublished
///
/// Properties:
/// * [publication]
/// * [replayed]
@BuiltValue()
abstract class WorkOrderTypePublished
    implements Built<WorkOrderTypePublished, WorkOrderTypePublishedBuilder> {
  @BuiltValueField(wireName: r'publication')
  WorkOrderTypeView get publication;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  WorkOrderTypePublished._();

  factory WorkOrderTypePublished(
          [void updates(WorkOrderTypePublishedBuilder b)]) =
      _$WorkOrderTypePublished;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypePublishedBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypePublished> get serializer =>
      _$WorkOrderTypePublishedSerializer();
}

class _$WorkOrderTypePublishedSerializer
    implements PrimitiveSerializer<WorkOrderTypePublished> {
  @override
  final Iterable<Type> types = const [
    WorkOrderTypePublished,
    _$WorkOrderTypePublished
  ];

  @override
  final String wireName = r'WorkOrderTypePublished';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypePublished object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publication';
    yield serializers.serialize(
      object.publication,
      specifiedType: const FullType(WorkOrderTypeView),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkOrderTypePublished object, {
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
    required WorkOrderTypePublishedBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publication':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(WorkOrderTypeView),
          ) as WorkOrderTypeView;
          result.publication.replace(valueDes);
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkOrderTypePublished deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypePublishedBuilder();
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
