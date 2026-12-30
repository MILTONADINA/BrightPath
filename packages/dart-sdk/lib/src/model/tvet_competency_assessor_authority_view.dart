//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_assessor_authority_view.g.dart';

/// TvetCompetencyAssessorAuthorityView
///
/// Properties:
/// * [requireQualification]
/// * [requireIndependence]
/// * [requireSecondAssessor]
@BuiltValue()
abstract class TvetCompetencyAssessorAuthorityView
    implements
        Built<TvetCompetencyAssessorAuthorityView,
            TvetCompetencyAssessorAuthorityViewBuilder> {
  @BuiltValueField(wireName: r'requireQualification')
  bool get requireQualification;

  @BuiltValueField(wireName: r'requireIndependence')
  bool get requireIndependence;

  @BuiltValueField(wireName: r'requireSecondAssessor')
  bool get requireSecondAssessor;

  TvetCompetencyAssessorAuthorityView._();

  factory TvetCompetencyAssessorAuthorityView(
          [void updates(TvetCompetencyAssessorAuthorityViewBuilder b)]) =
      _$TvetCompetencyAssessorAuthorityView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAssessorAuthorityViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAssessorAuthorityView> get serializer =>
      _$TvetCompetencyAssessorAuthorityViewSerializer();
}

class _$TvetCompetencyAssessorAuthorityViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAssessorAuthorityView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAssessorAuthorityView,
    _$TvetCompetencyAssessorAuthorityView
  ];

  @override
  final String wireName = r'TvetCompetencyAssessorAuthorityView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAssessorAuthorityView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'requireQualification';
    yield serializers.serialize(
      object.requireQualification,
      specifiedType: const FullType(bool),
    );
    yield r'requireIndependence';
    yield serializers.serialize(
      object.requireIndependence,
      specifiedType: const FullType(bool),
    );
    yield r'requireSecondAssessor';
    yield serializers.serialize(
      object.requireSecondAssessor,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAssessorAuthorityView object, {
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
    required TvetCompetencyAssessorAuthorityViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'requireQualification':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.requireQualification = valueDes;
          break;
        case r'requireIndependence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.requireIndependence = valueDes;
          break;
        case r'requireSecondAssessor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.requireSecondAssessor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAssessorAuthorityView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAssessorAuthorityViewBuilder();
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
