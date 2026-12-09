//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_contest_raised_view.g.dart';

/// ParticipationContestRaisedView
///
/// Properties:
/// * [contestId]
@BuiltValue()
abstract class ParticipationContestRaisedView
    implements
        Built<
          ParticipationContestRaisedView,
          ParticipationContestRaisedViewBuilder
        > {
  @BuiltValueField(wireName: r'contestId')
  String get contestId;

  ParticipationContestRaisedView._();

  factory ParticipationContestRaisedView([
    void updates(ParticipationContestRaisedViewBuilder b),
  ]) = _$ParticipationContestRaisedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationContestRaisedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationContestRaisedView> get serializer =>
      _$ParticipationContestRaisedViewSerializer();
}

class _$ParticipationContestRaisedViewSerializer
    implements PrimitiveSerializer<ParticipationContestRaisedView> {
  @override
  final Iterable<Type> types = const [
    ParticipationContestRaisedView,
    _$ParticipationContestRaisedView,
  ];

  @override
  final String wireName = r'ParticipationContestRaisedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationContestRaisedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'contestId';
    yield serializers.serialize(
      object.contestId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationContestRaisedView object, {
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
    required ParticipationContestRaisedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'contestId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contestId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationContestRaisedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationContestRaisedViewBuilder();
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
