//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_choice_view.g.dart';

/// RoundChoiceView
///
/// Properties:
/// * [id]
/// * [checkpoint]
/// * [roundTime]
/// * [schoolRecorded] - False: no school recorded; not issuable
@BuiltValue()
abstract class RoundChoiceView
    implements Built<RoundChoiceView, RoundChoiceViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'checkpoint')
  String get checkpoint;

  @BuiltValueField(wireName: r'round_time')
  DateTime get roundTime;

  /// False: no school recorded; not issuable
  @BuiltValueField(wireName: r'school_recorded')
  bool get schoolRecorded;

  RoundChoiceView._();

  factory RoundChoiceView([void updates(RoundChoiceViewBuilder b)]) =
      _$RoundChoiceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundChoiceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundChoiceView> get serializer =>
      _$RoundChoiceViewSerializer();
}

class _$RoundChoiceViewSerializer
    implements PrimitiveSerializer<RoundChoiceView> {
  @override
  final Iterable<Type> types = const [RoundChoiceView, _$RoundChoiceView];

  @override
  final String wireName = r'RoundChoiceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundChoiceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'checkpoint';
    yield serializers.serialize(
      object.checkpoint,
      specifiedType: const FullType(String),
    );
    yield r'round_time';
    yield serializers.serialize(
      object.roundTime,
      specifiedType: const FullType(DateTime),
    );
    yield r'school_recorded';
    yield serializers.serialize(
      object.schoolRecorded,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundChoiceView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RoundChoiceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'checkpoint':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.checkpoint = valueDes;
          break;
        case r'round_time':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.roundTime = valueDes;
          break;
        case r'school_recorded':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.schoolRecorded = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoundChoiceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundChoiceViewBuilder();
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
