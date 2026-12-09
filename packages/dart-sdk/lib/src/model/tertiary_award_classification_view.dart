//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_classification_course_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_award_classification_view.g.dart';

/// TertiaryAwardClassificationView
///
/// Properties:
/// * [id]
/// * [learnerRef]
/// * [awardRef]
/// * [scaleVersion]
/// * [roundingVersion]
/// * [repeatTreatment]
/// * [finalScore] - Exact decimal (numeric(9,4) column) as a string
/// * [classCode]
/// * [provenance]
/// * [replayed]
@BuiltValue()
abstract class TertiaryAwardClassificationView
    implements
        Built<
          TertiaryAwardClassificationView,
          TertiaryAwardClassificationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'award_ref')
  String get awardRef;

  @BuiltValueField(wireName: r'scale_version')
  String get scaleVersion;

  @BuiltValueField(wireName: r'rounding_version')
  String get roundingVersion;

  @BuiltValueField(wireName: r'repeat_treatment')
  String get repeatTreatment;

  /// Exact decimal (numeric(9,4) column) as a string
  @BuiltValueField(wireName: r'final_score')
  String get finalScore;

  @BuiltValueField(wireName: r'class_code')
  String get classCode;

  @BuiltValueField(wireName: r'provenance')
  BuiltList<TertiaryClassificationCourseView> get provenance;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryAwardClassificationView._();

  factory TertiaryAwardClassificationView([
    void updates(TertiaryAwardClassificationViewBuilder b),
  ]) = _$TertiaryAwardClassificationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAwardClassificationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAwardClassificationView> get serializer =>
      _$TertiaryAwardClassificationViewSerializer();
}

class _$TertiaryAwardClassificationViewSerializer
    implements PrimitiveSerializer<TertiaryAwardClassificationView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAwardClassificationView,
    _$TertiaryAwardClassificationView,
  ];

  @override
  final String wireName = r'TertiaryAwardClassificationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAwardClassificationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'award_ref';
    yield serializers.serialize(
      object.awardRef,
      specifiedType: const FullType(String),
    );
    yield r'scale_version';
    yield serializers.serialize(
      object.scaleVersion,
      specifiedType: const FullType(String),
    );
    yield r'rounding_version';
    yield serializers.serialize(
      object.roundingVersion,
      specifiedType: const FullType(String),
    );
    yield r'repeat_treatment';
    yield serializers.serialize(
      object.repeatTreatment,
      specifiedType: const FullType(String),
    );
    yield r'final_score';
    yield serializers.serialize(
      object.finalScore,
      specifiedType: const FullType(String),
    );
    yield r'class_code';
    yield serializers.serialize(
      object.classCode,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryClassificationCourseView),
      ]),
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
    TertiaryAwardClassificationView object, {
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
    required TertiaryAwardClassificationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'award_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardRef = valueDes;
          break;
        case r'scale_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scaleVersion = valueDes;
          break;
        case r'rounding_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roundingVersion = valueDes;
          break;
        case r'repeat_treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.repeatTreatment = valueDes;
          break;
        case r'final_score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.finalScore = valueDes;
          break;
        case r'class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classCode = valueDes;
          break;
        case r'provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryClassificationCourseView),
                    ]),
                  )
                  as BuiltList<TertiaryClassificationCourseView>;
          result.provenance.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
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
  TertiaryAwardClassificationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAwardClassificationViewBuilder();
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
