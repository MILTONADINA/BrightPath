//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_round_observation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_round_view.g.dart';

/// SecurityRoundView
///
/// Properties:
/// * [roundId]
/// * [windowStart]
/// * [windowEnd]
/// * [requiredCheckpoints]
/// * [state]
/// * [progress] - \"N of M checkpoints observed\"
/// * [observed]
/// * [required_]
/// * [missing]
/// * [nonQualifying]
/// * [observations]
@BuiltValue()
abstract class SecurityRoundView
    implements Built<SecurityRoundView, SecurityRoundViewBuilder> {
  @BuiltValueField(wireName: r'round_id')
  String get roundId;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'required_checkpoints')
  BuiltList<String> get requiredCheckpoints;

  @BuiltValueField(wireName: r'state')
  SecurityRoundViewStateEnum get state;
  // enum stateEnum {  completed,  incomplete,  flagged,  };

  /// \"N of M checkpoints observed\"
  @BuiltValueField(wireName: r'progress')
  String get progress;

  @BuiltValueField(wireName: r'observed')
  int get observed;

  @BuiltValueField(wireName: r'required')
  int get required_;

  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  @BuiltValueField(wireName: r'non_qualifying')
  BuiltList<String> get nonQualifying;

  @BuiltValueField(wireName: r'observations')
  BuiltList<SecurityRoundObservationView> get observations;

  SecurityRoundView._();

  factory SecurityRoundView([void updates(SecurityRoundViewBuilder b)]) =
      _$SecurityRoundView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityRoundViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityRoundView> get serializer =>
      _$SecurityRoundViewSerializer();
}

class _$SecurityRoundViewSerializer
    implements PrimitiveSerializer<SecurityRoundView> {
  @override
  final Iterable<Type> types = const [SecurityRoundView, _$SecurityRoundView];

  @override
  final String wireName = r'SecurityRoundView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityRoundView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'round_id';
    yield serializers.serialize(
      object.roundId,
      specifiedType: const FullType(String),
    );
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'required_checkpoints';
    yield serializers.serialize(
      object.requiredCheckpoints,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SecurityRoundViewStateEnum),
    );
    yield r'progress';
    yield serializers.serialize(
      object.progress,
      specifiedType: const FullType(String),
    );
    yield r'observed';
    yield serializers.serialize(
      object.observed,
      specifiedType: const FullType(int),
    );
    yield r'required';
    yield serializers.serialize(
      object.required_,
      specifiedType: const FullType(int),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'non_qualifying';
    yield serializers.serialize(
      object.nonQualifying,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'observations';
    yield serializers.serialize(
      object.observations,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityRoundObservationView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityRoundView object, {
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
    required SecurityRoundViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'round_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roundId = valueDes;
          break;
        case r'window_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'required_checkpoints':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requiredCheckpoints.replace(valueDes);
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SecurityRoundViewStateEnum),
                  )
                  as SecurityRoundViewStateEnum;
          result.state = valueDes;
          break;
        case r'progress':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.progress = valueDes;
          break;
        case r'observed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.observed = valueDes;
          break;
        case r'required':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.required_ = valueDes;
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
        case r'non_qualifying':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.nonQualifying.replace(valueDes);
          break;
        case r'observations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityRoundObservationView),
                    ]),
                  )
                  as BuiltList<SecurityRoundObservationView>;
          result.observations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityRoundView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityRoundViewBuilder();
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

class SecurityRoundViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const SecurityRoundViewStateEnum completed =
      _$securityRoundViewStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'incomplete')
  static const SecurityRoundViewStateEnum incomplete =
      _$securityRoundViewStateEnum_incomplete;
  @BuiltValueEnumConst(wireName: r'flagged')
  static const SecurityRoundViewStateEnum flagged =
      _$securityRoundViewStateEnum_flagged;

  static Serializer<SecurityRoundViewStateEnum> get serializer =>
      _$securityRoundViewStateEnumSerializer;

  const SecurityRoundViewStateEnum._(String name) : super(name);

  static BuiltSet<SecurityRoundViewStateEnum> get values =>
      _$securityRoundViewStateEnumValues;
  static SecurityRoundViewStateEnum valueOf(String name) =>
      _$securityRoundViewStateEnumValueOf(name);
}
