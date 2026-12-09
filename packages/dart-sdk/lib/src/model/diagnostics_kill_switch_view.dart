//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'diagnostics_kill_switch_view.g.dart';

/// DiagnosticsKillSwitchView
///
/// Properties:
/// * [environment]
/// * [killSwitch]
@BuiltValue()
abstract class DiagnosticsKillSwitchView
    implements
        Built<DiagnosticsKillSwitchView, DiagnosticsKillSwitchViewBuilder> {
  @BuiltValueField(wireName: r'environment')
  String get environment;

  @BuiltValueField(wireName: r'kill_switch')
  bool get killSwitch;

  DiagnosticsKillSwitchView._();

  factory DiagnosticsKillSwitchView([
    void updates(DiagnosticsKillSwitchViewBuilder b),
  ]) = _$DiagnosticsKillSwitchView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DiagnosticsKillSwitchViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DiagnosticsKillSwitchView> get serializer =>
      _$DiagnosticsKillSwitchViewSerializer();
}

class _$DiagnosticsKillSwitchViewSerializer
    implements PrimitiveSerializer<DiagnosticsKillSwitchView> {
  @override
  final Iterable<Type> types = const [
    DiagnosticsKillSwitchView,
    _$DiagnosticsKillSwitchView,
  ];

  @override
  final String wireName = r'DiagnosticsKillSwitchView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DiagnosticsKillSwitchView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'kill_switch';
    yield serializers.serialize(
      object.killSwitch,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DiagnosticsKillSwitchView object, {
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
    required DiagnosticsKillSwitchViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'kill_switch':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.killSwitch = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DiagnosticsKillSwitchView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DiagnosticsKillSwitchViewBuilder();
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
