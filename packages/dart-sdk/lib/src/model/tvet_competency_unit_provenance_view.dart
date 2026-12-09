//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_unit_provenance_view.g.dart';

/// TvetCompetencyUnitProvenanceView
///
/// Properties:
/// * [source_]
/// * [reference]
@BuiltValue()
abstract class TvetCompetencyUnitProvenanceView
    implements
        Built<
          TvetCompetencyUnitProvenanceView,
          TvetCompetencyUnitProvenanceViewBuilder
        > {
  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'reference')
  String get reference;

  TvetCompetencyUnitProvenanceView._();

  factory TvetCompetencyUnitProvenanceView([
    void updates(TvetCompetencyUnitProvenanceViewBuilder b),
  ]) = _$TvetCompetencyUnitProvenanceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyUnitProvenanceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyUnitProvenanceView> get serializer =>
      _$TvetCompetencyUnitProvenanceViewSerializer();
}

class _$TvetCompetencyUnitProvenanceViewSerializer
    implements PrimitiveSerializer<TvetCompetencyUnitProvenanceView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyUnitProvenanceView,
    _$TvetCompetencyUnitProvenanceView,
  ];

  @override
  final String wireName = r'TvetCompetencyUnitProvenanceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyUnitProvenanceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyUnitProvenanceView object, {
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
    required TvetCompetencyUnitProvenanceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyUnitProvenanceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyUnitProvenanceViewBuilder();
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
