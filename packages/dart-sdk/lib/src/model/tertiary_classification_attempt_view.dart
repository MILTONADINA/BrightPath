//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_classification_attempt_view.g.dart';

/// TertiaryClassificationAttemptView
///
/// Properties:
/// * [attemptNo]
/// * [score] - Exact decimal score
@BuiltValue()
abstract class TertiaryClassificationAttemptView
    implements
        Built<
          TertiaryClassificationAttemptView,
          TertiaryClassificationAttemptViewBuilder
        > {
  @BuiltValueField(wireName: r'attempt_no')
  int get attemptNo;

  /// Exact decimal score
  @BuiltValueField(wireName: r'score')
  String get score;

  TertiaryClassificationAttemptView._();

  factory TertiaryClassificationAttemptView([
    void updates(TertiaryClassificationAttemptViewBuilder b),
  ]) = _$TertiaryClassificationAttemptView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryClassificationAttemptViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryClassificationAttemptView> get serializer =>
      _$TertiaryClassificationAttemptViewSerializer();
}

class _$TertiaryClassificationAttemptViewSerializer
    implements PrimitiveSerializer<TertiaryClassificationAttemptView> {
  @override
  final Iterable<Type> types = const [
    TertiaryClassificationAttemptView,
    _$TertiaryClassificationAttemptView,
  ];

  @override
  final String wireName = r'TertiaryClassificationAttemptView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryClassificationAttemptView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt_no';
    yield serializers.serialize(
      object.attemptNo,
      specifiedType: const FullType(int),
    );
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryClassificationAttemptView object, {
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
    required TertiaryClassificationAttemptViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attempt_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.attemptNo = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.score = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryClassificationAttemptView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryClassificationAttemptViewBuilder();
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
