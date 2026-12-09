//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_exam_invigilator_transition_view.dart';
import 'package:brightpath_api/src/model/university_exam_invigilator_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_invigilator_replacement_view.g.dart';

/// UniversityExamInvigilatorReplacementView
///
/// Properties:
/// * [replaced]
/// * [replacement]
@BuiltValue()
abstract class UniversityExamInvigilatorReplacementView
    implements
        Built<
          UniversityExamInvigilatorReplacementView,
          UniversityExamInvigilatorReplacementViewBuilder
        > {
  @BuiltValueField(wireName: r'replaced')
  UniversityExamInvigilatorTransitionView get replaced;

  @BuiltValueField(wireName: r'replacement')
  UniversityExamInvigilatorView get replacement;

  UniversityExamInvigilatorReplacementView._();

  factory UniversityExamInvigilatorReplacementView([
    void updates(UniversityExamInvigilatorReplacementViewBuilder b),
  ]) = _$UniversityExamInvigilatorReplacementView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamInvigilatorReplacementViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamInvigilatorReplacementView> get serializer =>
      _$UniversityExamInvigilatorReplacementViewSerializer();
}

class _$UniversityExamInvigilatorReplacementViewSerializer
    implements PrimitiveSerializer<UniversityExamInvigilatorReplacementView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamInvigilatorReplacementView,
    _$UniversityExamInvigilatorReplacementView,
  ];

  @override
  final String wireName = r'UniversityExamInvigilatorReplacementView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamInvigilatorReplacementView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'replaced';
    yield serializers.serialize(
      object.replaced,
      specifiedType: const FullType(UniversityExamInvigilatorTransitionView),
    );
    yield r'replacement';
    yield serializers.serialize(
      object.replacement,
      specifiedType: const FullType(UniversityExamInvigilatorView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamInvigilatorReplacementView object, {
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
    required UniversityExamInvigilatorReplacementViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'replaced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamInvigilatorTransitionView,
                    ),
                  )
                  as UniversityExamInvigilatorTransitionView;
          result.replaced.replace(valueDes);
          break;
        case r'replacement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamInvigilatorView,
                    ),
                  )
                  as UniversityExamInvigilatorView;
          result.replacement.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamInvigilatorReplacementView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamInvigilatorReplacementViewBuilder();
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
