//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_history_event_view.g.dart';

/// TertiaryWaitlistHistoryEventView
///
/// Properties:
/// * [event]
/// * [at]
@BuiltValue()
abstract class TertiaryWaitlistHistoryEventView
    implements
        Built<
          TertiaryWaitlistHistoryEventView,
          TertiaryWaitlistHistoryEventViewBuilder
        > {
  @BuiltValueField(wireName: r'event')
  String get event;

  @BuiltValueField(wireName: r'at')
  DateTime get at;

  TertiaryWaitlistHistoryEventView._();

  factory TertiaryWaitlistHistoryEventView([
    void updates(TertiaryWaitlistHistoryEventViewBuilder b),
  ]) = _$TertiaryWaitlistHistoryEventView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistHistoryEventViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistHistoryEventView> get serializer =>
      _$TertiaryWaitlistHistoryEventViewSerializer();
}

class _$TertiaryWaitlistHistoryEventViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistHistoryEventView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistHistoryEventView,
    _$TertiaryWaitlistHistoryEventView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistHistoryEventView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistHistoryEventView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event';
    yield serializers.serialize(
      object.event,
      specifiedType: const FullType(String),
    );
    yield r'at';
    yield serializers.serialize(
      object.at,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistHistoryEventView object, {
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
    required TertiaryWaitlistHistoryEventViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.event = valueDes;
          break;
        case r'at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.at = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistHistoryEventView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistHistoryEventViewBuilder();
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
