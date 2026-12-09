//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_classification_attempt_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_classification_course_view.g.dart';

/// TertiaryClassificationCourseView
///
/// Properties:
/// * [courseRef]
/// * [treatment]
/// * [counted] - Exact decimal counted score
/// * [attempts]
@BuiltValue()
abstract class TertiaryClassificationCourseView
    implements
        Built<
          TertiaryClassificationCourseView,
          TertiaryClassificationCourseViewBuilder
        > {
  @BuiltValueField(wireName: r'course_ref')
  String get courseRef;

  @BuiltValueField(wireName: r'treatment')
  String get treatment;

  /// Exact decimal counted score
  @BuiltValueField(wireName: r'counted')
  String get counted;

  @BuiltValueField(wireName: r'attempts')
  BuiltList<TertiaryClassificationAttemptView> get attempts;

  TertiaryClassificationCourseView._();

  factory TertiaryClassificationCourseView([
    void updates(TertiaryClassificationCourseViewBuilder b),
  ]) = _$TertiaryClassificationCourseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryClassificationCourseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryClassificationCourseView> get serializer =>
      _$TertiaryClassificationCourseViewSerializer();
}

class _$TertiaryClassificationCourseViewSerializer
    implements PrimitiveSerializer<TertiaryClassificationCourseView> {
  @override
  final Iterable<Type> types = const [
    TertiaryClassificationCourseView,
    _$TertiaryClassificationCourseView,
  ];

  @override
  final String wireName = r'TertiaryClassificationCourseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryClassificationCourseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_ref';
    yield serializers.serialize(
      object.courseRef,
      specifiedType: const FullType(String),
    );
    yield r'treatment';
    yield serializers.serialize(
      object.treatment,
      specifiedType: const FullType(String),
    );
    yield r'counted';
    yield serializers.serialize(
      object.counted,
      specifiedType: const FullType(String),
    );
    yield r'attempts';
    yield serializers.serialize(
      object.attempts,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryClassificationAttemptView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryClassificationCourseView object, {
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
    required TertiaryClassificationCourseViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseRef = valueDes;
          break;
        case r'treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.treatment = valueDes;
          break;
        case r'counted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.counted = valueDes;
          break;
        case r'attempts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryClassificationAttemptView),
                    ]),
                  )
                  as BuiltList<TertiaryClassificationAttemptView>;
          result.attempts.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryClassificationCourseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryClassificationCourseViewBuilder();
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
