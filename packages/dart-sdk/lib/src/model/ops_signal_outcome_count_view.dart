//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ops_signal_outcome_count_view.g.dart';

/// OpsSignalOutcomeCountView
///
/// Properties:
/// * [outcome]
/// * [count]
@BuiltValue()
abstract class OpsSignalOutcomeCountView
    implements
        Built<OpsSignalOutcomeCountView, OpsSignalOutcomeCountViewBuilder> {
  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  @BuiltValueField(wireName: r'count')
  int get count;

  OpsSignalOutcomeCountView._();

  factory OpsSignalOutcomeCountView([
    void updates(OpsSignalOutcomeCountViewBuilder b),
  ]) = _$OpsSignalOutcomeCountView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpsSignalOutcomeCountViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpsSignalOutcomeCountView> get serializer =>
      _$OpsSignalOutcomeCountViewSerializer();
}

class _$OpsSignalOutcomeCountViewSerializer
    implements PrimitiveSerializer<OpsSignalOutcomeCountView> {
  @override
  final Iterable<Type> types = const [
    OpsSignalOutcomeCountView,
    _$OpsSignalOutcomeCountView,
  ];

  @override
  final String wireName = r'OpsSignalOutcomeCountView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpsSignalOutcomeCountView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpsSignalOutcomeCountView object, {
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
    required OpsSignalOutcomeCountViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
  OpsSignalOutcomeCountView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpsSignalOutcomeCountViewBuilder();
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
