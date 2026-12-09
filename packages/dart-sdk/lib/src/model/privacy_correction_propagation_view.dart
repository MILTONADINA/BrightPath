//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_correction_propagation_view.g.dart';

/// PrivacyCorrectionPropagationView
///
/// Properties:
/// * [target]
/// * [state]
@BuiltValue()
abstract class PrivacyCorrectionPropagationView
    implements
        Built<
          PrivacyCorrectionPropagationView,
          PrivacyCorrectionPropagationViewBuilder
        > {
  @BuiltValueField(wireName: r'target')
  String get target;

  @BuiltValueField(wireName: r'state')
  String get state;

  PrivacyCorrectionPropagationView._();

  factory PrivacyCorrectionPropagationView([
    void updates(PrivacyCorrectionPropagationViewBuilder b),
  ]) = _$PrivacyCorrectionPropagationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyCorrectionPropagationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyCorrectionPropagationView> get serializer =>
      _$PrivacyCorrectionPropagationViewSerializer();
}

class _$PrivacyCorrectionPropagationViewSerializer
    implements PrimitiveSerializer<PrivacyCorrectionPropagationView> {
  @override
  final Iterable<Type> types = const [
    PrivacyCorrectionPropagationView,
    _$PrivacyCorrectionPropagationView,
  ];

  @override
  final String wireName = r'PrivacyCorrectionPropagationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyCorrectionPropagationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'target';
    yield serializers.serialize(
      object.target,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyCorrectionPropagationView object, {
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
    required PrivacyCorrectionPropagationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'target':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.target = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyCorrectionPropagationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyCorrectionPropagationViewBuilder();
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
