//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_aggregate_cell_view.g.dart';

/// ConductAggregateCellView
///
/// Properties:
/// * [label]
/// * [count]
@BuiltValue()
abstract class ConductAggregateCellView
    implements
        Built<ConductAggregateCellView, ConductAggregateCellViewBuilder> {
  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'count')
  int? get count;

  ConductAggregateCellView._();

  factory ConductAggregateCellView([
    void updates(ConductAggregateCellViewBuilder b),
  ]) = _$ConductAggregateCellView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductAggregateCellViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductAggregateCellView> get serializer =>
      _$ConductAggregateCellViewSerializer();
}

class _$ConductAggregateCellViewSerializer
    implements PrimitiveSerializer<ConductAggregateCellView> {
  @override
  final Iterable<Type> types = const [
    ConductAggregateCellView,
    _$ConductAggregateCellView,
  ];

  @override
  final String wireName = r'ConductAggregateCellView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductAggregateCellView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield object.count == null
        ? null
        : serializers.serialize(
            object.count,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductAggregateCellView object, {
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
    required ConductAggregateCellViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductAggregateCellView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductAggregateCellViewBuilder();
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
