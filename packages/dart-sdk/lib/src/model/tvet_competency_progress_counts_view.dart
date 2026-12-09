//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_progress_counts_view.g.dart';

/// TvetCompetencyProgressCountsView
///
/// Properties:
/// * [competent]
/// * [notYetCompetent]
/// * [unassessed]
/// * [missing]
/// * [pending]
/// * [conflicted]
/// * [invalidated]
@BuiltValue()
abstract class TvetCompetencyProgressCountsView
    implements
        Built<
          TvetCompetencyProgressCountsView,
          TvetCompetencyProgressCountsViewBuilder
        > {
  @BuiltValueField(wireName: r'competent')
  int get competent;

  @BuiltValueField(wireName: r'notYetCompetent')
  int get notYetCompetent;

  @BuiltValueField(wireName: r'unassessed')
  int get unassessed;

  @BuiltValueField(wireName: r'missing')
  int get missing;

  @BuiltValueField(wireName: r'pending')
  int get pending;

  @BuiltValueField(wireName: r'conflicted')
  int get conflicted;

  @BuiltValueField(wireName: r'invalidated')
  int get invalidated;

  TvetCompetencyProgressCountsView._();

  factory TvetCompetencyProgressCountsView([
    void updates(TvetCompetencyProgressCountsViewBuilder b),
  ]) = _$TvetCompetencyProgressCountsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyProgressCountsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyProgressCountsView> get serializer =>
      _$TvetCompetencyProgressCountsViewSerializer();
}

class _$TvetCompetencyProgressCountsViewSerializer
    implements PrimitiveSerializer<TvetCompetencyProgressCountsView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyProgressCountsView,
    _$TvetCompetencyProgressCountsView,
  ];

  @override
  final String wireName = r'TvetCompetencyProgressCountsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyProgressCountsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'competent';
    yield serializers.serialize(
      object.competent,
      specifiedType: const FullType(int),
    );
    yield r'notYetCompetent';
    yield serializers.serialize(
      object.notYetCompetent,
      specifiedType: const FullType(int),
    );
    yield r'unassessed';
    yield serializers.serialize(
      object.unassessed,
      specifiedType: const FullType(int),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(int),
    );
    yield r'pending';
    yield serializers.serialize(
      object.pending,
      specifiedType: const FullType(int),
    );
    yield r'conflicted';
    yield serializers.serialize(
      object.conflicted,
      specifiedType: const FullType(int),
    );
    yield r'invalidated';
    yield serializers.serialize(
      object.invalidated,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyProgressCountsView object, {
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
    required TvetCompetencyProgressCountsViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'competent':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.competent = valueDes;
          break;
        case r'notYetCompetent':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.notYetCompetent = valueDes;
          break;
        case r'unassessed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.unassessed = valueDes;
          break;
        case r'missing':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.missing = valueDes;
          break;
        case r'pending':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.pending = valueDes;
          break;
        case r'conflicted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.conflicted = valueDes;
          break;
        case r'invalidated':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.invalidated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyProgressCountsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyProgressCountsViewBuilder();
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
