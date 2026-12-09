//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ops_journey_signal_view.dart';
import 'package:brightpath_api/src/model/ops_signal_drop_count_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ops_journey_signals_view.g.dart';

/// OpsJourneySignalsView
///
/// Properties:
/// * [journey]
/// * [windowSeconds]
/// * [signals]
/// * [drops]
@BuiltValue()
abstract class OpsJourneySignalsView
    implements Built<OpsJourneySignalsView, OpsJourneySignalsViewBuilder> {
  @BuiltValueField(wireName: r'journey')
  String get journey;

  @BuiltValueField(wireName: r'window_seconds')
  int get windowSeconds;

  @BuiltValueField(wireName: r'signals')
  BuiltList<OpsJourneySignalView> get signals;

  @BuiltValueField(wireName: r'drops')
  BuiltList<OpsSignalDropCountView> get drops;

  OpsJourneySignalsView._();

  factory OpsJourneySignalsView([
    void updates(OpsJourneySignalsViewBuilder b),
  ]) = _$OpsJourneySignalsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpsJourneySignalsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpsJourneySignalsView> get serializer =>
      _$OpsJourneySignalsViewSerializer();
}

class _$OpsJourneySignalsViewSerializer
    implements PrimitiveSerializer<OpsJourneySignalsView> {
  @override
  final Iterable<Type> types = const [
    OpsJourneySignalsView,
    _$OpsJourneySignalsView,
  ];

  @override
  final String wireName = r'OpsJourneySignalsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpsJourneySignalsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'journey';
    yield serializers.serialize(
      object.journey,
      specifiedType: const FullType(String),
    );
    yield r'window_seconds';
    yield serializers.serialize(
      object.windowSeconds,
      specifiedType: const FullType(int),
    );
    yield r'signals';
    yield serializers.serialize(
      object.signals,
      specifiedType: const FullType(BuiltList, [
        FullType(OpsJourneySignalView),
      ]),
    );
    yield r'drops';
    yield serializers.serialize(
      object.drops,
      specifiedType: const FullType(BuiltList, [
        FullType(OpsSignalDropCountView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpsJourneySignalsView object, {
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
    required OpsJourneySignalsViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'journey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journey = valueDes;
          break;
        case r'window_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.windowSeconds = valueDes;
          break;
        case r'signals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(OpsJourneySignalView),
                    ]),
                  )
                  as BuiltList<OpsJourneySignalView>;
          result.signals.replace(valueDes);
          break;
        case r'drops':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(OpsSignalDropCountView),
                    ]),
                  )
                  as BuiltList<OpsSignalDropCountView>;
          result.drops.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OpsJourneySignalsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpsJourneySignalsViewBuilder();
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
