//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_required_evidence_view.g.dart';

/// TvetCompetencyRequiredEvidenceView
///
/// Properties:
/// * [componentKey]
/// * [evidenceForms]
@BuiltValue()
abstract class TvetCompetencyRequiredEvidenceView
    implements
        Built<
          TvetCompetencyRequiredEvidenceView,
          TvetCompetencyRequiredEvidenceViewBuilder
        > {
  @BuiltValueField(wireName: r'componentKey')
  String get componentKey;

  @BuiltValueField(wireName: r'evidenceForms')
  BuiltList<String> get evidenceForms;

  TvetCompetencyRequiredEvidenceView._();

  factory TvetCompetencyRequiredEvidenceView([
    void updates(TvetCompetencyRequiredEvidenceViewBuilder b),
  ]) = _$TvetCompetencyRequiredEvidenceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyRequiredEvidenceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyRequiredEvidenceView> get serializer =>
      _$TvetCompetencyRequiredEvidenceViewSerializer();
}

class _$TvetCompetencyRequiredEvidenceViewSerializer
    implements PrimitiveSerializer<TvetCompetencyRequiredEvidenceView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyRequiredEvidenceView,
    _$TvetCompetencyRequiredEvidenceView,
  ];

  @override
  final String wireName = r'TvetCompetencyRequiredEvidenceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyRequiredEvidenceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'componentKey';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'evidenceForms';
    yield serializers.serialize(
      object.evidenceForms,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyRequiredEvidenceView object, {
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
    required TvetCompetencyRequiredEvidenceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'componentKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
          break;
        case r'evidenceForms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceForms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyRequiredEvidenceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyRequiredEvidenceViewBuilder();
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
