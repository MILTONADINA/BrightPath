//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_contest_review_view.g.dart';

/// ParticipationContestReviewView
///
/// Properties:
/// * [state]
/// * [outcome]
@BuiltValue()
abstract class ParticipationContestReviewView
    implements
        Built<
          ParticipationContestReviewView,
          ParticipationContestReviewViewBuilder
        > {
  @BuiltValueField(wireName: r'state')
  ParticipationContestReviewViewStateEnum get state;
  // enum stateEnum {  OPEN,  REVIEWED,  };

  @BuiltValueField(wireName: r'outcome')
  ParticipationContestReviewViewOutcomeEnum get outcome;
  // enum outcomeEnum {  UPHELD,  REJECTED,  NEEDS_INFO,  };

  ParticipationContestReviewView._();

  factory ParticipationContestReviewView([
    void updates(ParticipationContestReviewViewBuilder b),
  ]) = _$ParticipationContestReviewView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationContestReviewViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationContestReviewView> get serializer =>
      _$ParticipationContestReviewViewSerializer();
}

class _$ParticipationContestReviewViewSerializer
    implements PrimitiveSerializer<ParticipationContestReviewView> {
  @override
  final Iterable<Type> types = const [
    ParticipationContestReviewView,
    _$ParticipationContestReviewView,
  ];

  @override
  final String wireName = r'ParticipationContestReviewView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationContestReviewView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ParticipationContestReviewViewStateEnum),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ParticipationContestReviewViewOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationContestReviewView object, {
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
    required ParticipationContestReviewViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ParticipationContestReviewViewStateEnum,
                    ),
                  )
                  as ParticipationContestReviewViewStateEnum;
          result.state = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ParticipationContestReviewViewOutcomeEnum,
                    ),
                  )
                  as ParticipationContestReviewViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationContestReviewView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationContestReviewViewBuilder();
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

class ParticipationContestReviewViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const ParticipationContestReviewViewStateEnum OPEN =
      _$participationContestReviewViewStateEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'REVIEWED')
  static const ParticipationContestReviewViewStateEnum REVIEWED =
      _$participationContestReviewViewStateEnum_REVIEWED;

  static Serializer<ParticipationContestReviewViewStateEnum> get serializer =>
      _$participationContestReviewViewStateEnumSerializer;

  const ParticipationContestReviewViewStateEnum._(String name) : super(name);

  static BuiltSet<ParticipationContestReviewViewStateEnum> get values =>
      _$participationContestReviewViewStateEnumValues;
  static ParticipationContestReviewViewStateEnum valueOf(String name) =>
      _$participationContestReviewViewStateEnumValueOf(name);
}

class ParticipationContestReviewViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UPHELD')
  static const ParticipationContestReviewViewOutcomeEnum UPHELD =
      _$participationContestReviewViewOutcomeEnum_UPHELD;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const ParticipationContestReviewViewOutcomeEnum REJECTED =
      _$participationContestReviewViewOutcomeEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'NEEDS_INFO')
  static const ParticipationContestReviewViewOutcomeEnum NEEDS_INFO =
      _$participationContestReviewViewOutcomeEnum_NEEDS_INFO;

  static Serializer<ParticipationContestReviewViewOutcomeEnum> get serializer =>
      _$participationContestReviewViewOutcomeEnumSerializer;

  const ParticipationContestReviewViewOutcomeEnum._(String name) : super(name);

  static BuiltSet<ParticipationContestReviewViewOutcomeEnum> get values =>
      _$participationContestReviewViewOutcomeEnumValues;
  static ParticipationContestReviewViewOutcomeEnum valueOf(String name) =>
      _$participationContestReviewViewOutcomeEnumValueOf(name);
}
