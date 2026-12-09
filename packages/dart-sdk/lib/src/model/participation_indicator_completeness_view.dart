//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_indicator_completeness_view.g.dart';

/// ParticipationIndicatorCompletenessView
///
/// Properties:
/// * [present]
/// * [missing]
/// * [stale]
@BuiltValue()
abstract class ParticipationIndicatorCompletenessView
    implements
        Built<
          ParticipationIndicatorCompletenessView,
          ParticipationIndicatorCompletenessViewBuilder
        > {
  @BuiltValueField(wireName: r'present')
  BuiltList<String> get present;

  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  @BuiltValueField(wireName: r'stale')
  BuiltList<String> get stale;

  ParticipationIndicatorCompletenessView._();

  factory ParticipationIndicatorCompletenessView([
    void updates(ParticipationIndicatorCompletenessViewBuilder b),
  ]) = _$ParticipationIndicatorCompletenessView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationIndicatorCompletenessViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationIndicatorCompletenessView> get serializer =>
      _$ParticipationIndicatorCompletenessViewSerializer();
}

class _$ParticipationIndicatorCompletenessViewSerializer
    implements PrimitiveSerializer<ParticipationIndicatorCompletenessView> {
  @override
  final Iterable<Type> types = const [
    ParticipationIndicatorCompletenessView,
    _$ParticipationIndicatorCompletenessView,
  ];

  @override
  final String wireName = r'ParticipationIndicatorCompletenessView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationIndicatorCompletenessView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'present';
    yield serializers.serialize(
      object.present,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'stale';
    yield serializers.serialize(
      object.stale,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationIndicatorCompletenessView object, {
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
    required ParticipationIndicatorCompletenessViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.present.replace(valueDes);
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        case r'stale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.stale.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationIndicatorCompletenessView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationIndicatorCompletenessViewBuilder();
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
