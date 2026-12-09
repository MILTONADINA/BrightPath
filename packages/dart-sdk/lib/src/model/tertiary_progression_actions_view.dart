//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_actions_view.g.dart';

/// TertiaryProgressionActionsView
///
/// Properties:
/// * [decide]
/// * [discontinue]
@BuiltValue()
abstract class TertiaryProgressionActionsView
    implements
        Built<
          TertiaryProgressionActionsView,
          TertiaryProgressionActionsViewBuilder
        > {
  @BuiltValueField(wireName: r'decide')
  bool get decide;

  @BuiltValueField(wireName: r'discontinue')
  bool get discontinue;

  TertiaryProgressionActionsView._();

  factory TertiaryProgressionActionsView([
    void updates(TertiaryProgressionActionsViewBuilder b),
  ]) = _$TertiaryProgressionActionsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProgressionActionsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionActionsView> get serializer =>
      _$TertiaryProgressionActionsViewSerializer();
}

class _$TertiaryProgressionActionsViewSerializer
    implements PrimitiveSerializer<TertiaryProgressionActionsView> {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionActionsView,
    _$TertiaryProgressionActionsView,
  ];

  @override
  final String wireName = r'TertiaryProgressionActionsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionActionsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decide';
    yield serializers.serialize(
      object.decide,
      specifiedType: const FullType(bool),
    );
    yield r'discontinue';
    yield serializers.serialize(
      object.discontinue,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryProgressionActionsView object, {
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
    required TertiaryProgressionActionsViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decide':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.decide = valueDes;
          break;
        case r'discontinue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.discontinue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryProgressionActionsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProgressionActionsViewBuilder();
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
