//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ops_signal_outcome_count_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ops_journey_signal_view.g.dart';

/// OpsJourneySignalView
///
/// Properties:
/// * [signalName]
/// * [unit]
/// * [alertOwner]
/// * [runbookRef]
/// * [state]
/// * [alerting]
/// * [lastSeen]
/// * [stateAgeSeconds]
/// * [outcomes]
@BuiltValue()
abstract class OpsJourneySignalView
    implements Built<OpsJourneySignalView, OpsJourneySignalViewBuilder> {
  @BuiltValueField(wireName: r'signal_name')
  String get signalName;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'alert_owner')
  String get alertOwner;

  @BuiltValueField(wireName: r'runbook_ref')
  String get runbookRef;

  @BuiltValueField(wireName: r'state')
  OpsJourneySignalViewStateEnum get state;
  // enum stateEnum {  OBSERVED,  MISSING,  UNKNOWN,  };

  @BuiltValueField(wireName: r'alerting')
  bool get alerting;

  @BuiltValueField(wireName: r'last_seen')
  DateTime? get lastSeen;

  @BuiltValueField(wireName: r'state_age_seconds')
  int? get stateAgeSeconds;

  @BuiltValueField(wireName: r'outcomes')
  BuiltList<OpsSignalOutcomeCountView> get outcomes;

  OpsJourneySignalView._();

  factory OpsJourneySignalView([void updates(OpsJourneySignalViewBuilder b)]) =
      _$OpsJourneySignalView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpsJourneySignalViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpsJourneySignalView> get serializer =>
      _$OpsJourneySignalViewSerializer();
}

class _$OpsJourneySignalViewSerializer
    implements PrimitiveSerializer<OpsJourneySignalView> {
  @override
  final Iterable<Type> types = const [
    OpsJourneySignalView,
    _$OpsJourneySignalView,
  ];

  @override
  final String wireName = r'OpsJourneySignalView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpsJourneySignalView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'signal_name';
    yield serializers.serialize(
      object.signalName,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'alert_owner';
    yield serializers.serialize(
      object.alertOwner,
      specifiedType: const FullType(String),
    );
    yield r'runbook_ref';
    yield serializers.serialize(
      object.runbookRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(OpsJourneySignalViewStateEnum),
    );
    yield r'alerting';
    yield serializers.serialize(
      object.alerting,
      specifiedType: const FullType(bool),
    );
    yield r'last_seen';
    yield object.lastSeen == null
        ? null
        : serializers.serialize(
            object.lastSeen,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'state_age_seconds';
    yield object.stateAgeSeconds == null
        ? null
        : serializers.serialize(
            object.stateAgeSeconds,
            specifiedType: const FullType.nullable(int),
          );
    yield r'outcomes';
    yield serializers.serialize(
      object.outcomes,
      specifiedType: const FullType(BuiltList, [
        FullType(OpsSignalOutcomeCountView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpsJourneySignalView object, {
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
    required OpsJourneySignalViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'signal_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signalName = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        case r'alert_owner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alertOwner = valueDes;
          break;
        case r'runbook_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runbookRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      OpsJourneySignalViewStateEnum,
                    ),
                  )
                  as OpsJourneySignalViewStateEnum;
          result.state = valueDes;
          break;
        case r'alerting':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.alerting = valueDes;
          break;
        case r'last_seen':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastSeen = valueDes;
          break;
        case r'state_age_seconds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.stateAgeSeconds = valueDes;
          break;
        case r'outcomes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(OpsSignalOutcomeCountView),
                    ]),
                  )
                  as BuiltList<OpsSignalOutcomeCountView>;
          result.outcomes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OpsJourneySignalView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpsJourneySignalViewBuilder();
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

class OpsJourneySignalViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OBSERVED')
  static const OpsJourneySignalViewStateEnum OBSERVED =
      _$opsJourneySignalViewStateEnum_OBSERVED;
  @BuiltValueEnumConst(wireName: r'MISSING')
  static const OpsJourneySignalViewStateEnum MISSING =
      _$opsJourneySignalViewStateEnum_MISSING;
  @BuiltValueEnumConst(wireName: r'UNKNOWN')
  static const OpsJourneySignalViewStateEnum UNKNOWN =
      _$opsJourneySignalViewStateEnum_UNKNOWN;

  static Serializer<OpsJourneySignalViewStateEnum> get serializer =>
      _$opsJourneySignalViewStateEnumSerializer;

  const OpsJourneySignalViewStateEnum._(String name) : super(name);

  static BuiltSet<OpsJourneySignalViewStateEnum> get values =>
      _$opsJourneySignalViewStateEnumValues;
  static OpsJourneySignalViewStateEnum valueOf(String name) =>
      _$opsJourneySignalViewStateEnumValueOf(name);
}
