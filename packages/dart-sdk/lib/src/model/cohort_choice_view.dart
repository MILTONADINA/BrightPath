//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_choice_view.g.dart';

/// CohortChoiceView
///
/// Properties:
/// * [cohortKey]
@BuiltValue()
abstract class CohortChoiceView
    implements Built<CohortChoiceView, CohortChoiceViewBuilder> {
  @BuiltValueField(wireName: r'cohort_key')
  String get cohortKey;

  CohortChoiceView._();

  factory CohortChoiceView([void updates(CohortChoiceViewBuilder b)]) =
      _$CohortChoiceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortChoiceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortChoiceView> get serializer =>
      _$CohortChoiceViewSerializer();
}

class _$CohortChoiceViewSerializer
    implements PrimitiveSerializer<CohortChoiceView> {
  @override
  final Iterable<Type> types = const [CohortChoiceView, _$CohortChoiceView];

  @override
  final String wireName = r'CohortChoiceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortChoiceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort_key';
    yield serializers.serialize(
      object.cohortKey,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortChoiceView object, {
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
    required CohortChoiceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortKey = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortChoiceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortChoiceViewBuilder();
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
