//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_deferral_actions_view.g.dart';

/// TertiaryDeferralActionsView
///
/// Properties:
/// * [decide]
/// * [readReason] - Caller holds the separate protected-reason grant
@BuiltValue()
abstract class TertiaryDeferralActionsView
    implements
        Built<TertiaryDeferralActionsView, TertiaryDeferralActionsViewBuilder> {
  @BuiltValueField(wireName: r'decide')
  bool get decide;

  /// Caller holds the separate protected-reason grant
  @BuiltValueField(wireName: r'read_reason')
  bool get readReason;

  TertiaryDeferralActionsView._();

  factory TertiaryDeferralActionsView([
    void updates(TertiaryDeferralActionsViewBuilder b),
  ]) = _$TertiaryDeferralActionsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDeferralActionsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDeferralActionsView> get serializer =>
      _$TertiaryDeferralActionsViewSerializer();
}

class _$TertiaryDeferralActionsViewSerializer
    implements PrimitiveSerializer<TertiaryDeferralActionsView> {
  @override
  final Iterable<Type> types = const [
    TertiaryDeferralActionsView,
    _$TertiaryDeferralActionsView,
  ];

  @override
  final String wireName = r'TertiaryDeferralActionsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDeferralActionsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decide';
    yield serializers.serialize(
      object.decide,
      specifiedType: const FullType(bool),
    );
    yield r'read_reason';
    yield serializers.serialize(
      object.readReason,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDeferralActionsView object, {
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
    required TertiaryDeferralActionsViewBuilder result,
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
        case r'read_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.readReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDeferralActionsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDeferralActionsViewBuilder();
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
