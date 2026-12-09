//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_physical_state_counts_view.g.dart';

/// BoardingPhysicalStateCountsView
///
/// Properties:
/// * [NOT_RECORDED]
@BuiltValue()
abstract class BoardingPhysicalStateCountsView
    implements
        Built<
          BoardingPhysicalStateCountsView,
          BoardingPhysicalStateCountsViewBuilder
        > {
  @BuiltValueField(wireName: r'NOT_RECORDED')
  int get NOT_RECORDED;

  BoardingPhysicalStateCountsView._();

  factory BoardingPhysicalStateCountsView([
    void updates(BoardingPhysicalStateCountsViewBuilder b),
  ]) = _$BoardingPhysicalStateCountsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingPhysicalStateCountsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingPhysicalStateCountsView> get serializer =>
      _$BoardingPhysicalStateCountsViewSerializer();
}

class _$BoardingPhysicalStateCountsViewSerializer
    implements PrimitiveSerializer<BoardingPhysicalStateCountsView> {
  @override
  final Iterable<Type> types = const [
    BoardingPhysicalStateCountsView,
    _$BoardingPhysicalStateCountsView,
  ];

  @override
  final String wireName = r'BoardingPhysicalStateCountsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingPhysicalStateCountsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'NOT_RECORDED';
    yield serializers.serialize(
      object.NOT_RECORDED,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingPhysicalStateCountsView object, {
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
    required BoardingPhysicalStateCountsViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'NOT_RECORDED':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.NOT_RECORDED = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingPhysicalStateCountsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingPhysicalStateCountsViewBuilder();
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
