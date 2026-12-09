//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_response_view.g.dart';

/// TertiaryWaitlistResponseView
///
/// Properties:
/// * [offerId]
/// * [state]
/// * [replayed]
@BuiltValue()
abstract class TertiaryWaitlistResponseView
    implements
        Built<
          TertiaryWaitlistResponseView,
          TertiaryWaitlistResponseViewBuilder
        > {
  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryWaitlistResponseView._();

  factory TertiaryWaitlistResponseView([
    void updates(TertiaryWaitlistResponseViewBuilder b),
  ]) = _$TertiaryWaitlistResponseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistResponseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistResponseView> get serializer =>
      _$TertiaryWaitlistResponseViewSerializer();
}

class _$TertiaryWaitlistResponseViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistResponseView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistResponseView,
    _$TertiaryWaitlistResponseView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistResponseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistResponseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistResponseView object, {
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
    required TertiaryWaitlistResponseViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerId = valueDes;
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
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistResponseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistResponseViewBuilder();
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
