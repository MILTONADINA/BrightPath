//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/safety_decision_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'safety_decision_recorded.g.dart';

/// SafetyDecisionRecorded
///
/// Properties:
/// * [decision]
/// * [replayed]
@BuiltValue()
abstract class SafetyDecisionRecorded
    implements Built<SafetyDecisionRecorded, SafetyDecisionRecordedBuilder> {
  @BuiltValueField(wireName: r'decision')
  SafetyDecisionView get decision;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  SafetyDecisionRecorded._();

  factory SafetyDecisionRecorded(
          [void updates(SafetyDecisionRecordedBuilder b)]) =
      _$SafetyDecisionRecorded;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SafetyDecisionRecordedBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SafetyDecisionRecorded> get serializer =>
      _$SafetyDecisionRecordedSerializer();
}

class _$SafetyDecisionRecordedSerializer
    implements PrimitiveSerializer<SafetyDecisionRecorded> {
  @override
  final Iterable<Type> types = const [
    SafetyDecisionRecorded,
    _$SafetyDecisionRecorded
  ];

  @override
  final String wireName = r'SafetyDecisionRecorded';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SafetyDecisionRecorded object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(SafetyDecisionView),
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
    SafetyDecisionRecorded object, {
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
    required SafetyDecisionRecordedBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SafetyDecisionView),
          ) as SafetyDecisionView;
          result.decision.replace(valueDes);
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
  SafetyDecisionRecorded deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SafetyDecisionRecordedBuilder();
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
