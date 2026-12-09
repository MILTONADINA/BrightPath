//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ops_signal_drop_count_view.g.dart';

/// OpsSignalDropCountView
///
/// Properties:
/// * [reason]
/// * [count]
@BuiltValue()
abstract class OpsSignalDropCountView
    implements Built<OpsSignalDropCountView, OpsSignalDropCountViewBuilder> {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'count')
  int get count;

  OpsSignalDropCountView._();

  factory OpsSignalDropCountView([
    void updates(OpsSignalDropCountViewBuilder b),
  ]) = _$OpsSignalDropCountView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpsSignalDropCountViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpsSignalDropCountView> get serializer =>
      _$OpsSignalDropCountViewSerializer();
}

class _$OpsSignalDropCountViewSerializer
    implements PrimitiveSerializer<OpsSignalDropCountView> {
  @override
  final Iterable<Type> types = const [
    OpsSignalDropCountView,
    _$OpsSignalDropCountView,
  ];

  @override
  final String wireName = r'OpsSignalDropCountView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpsSignalDropCountView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpsSignalDropCountView object, {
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
    required OpsSignalDropCountViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OpsSignalDropCountView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpsSignalDropCountViewBuilder();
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
