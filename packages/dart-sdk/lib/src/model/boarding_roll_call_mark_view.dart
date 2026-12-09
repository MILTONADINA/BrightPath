//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_roll_call_mark_view.g.dart';

/// BoardingRollCallMarkView
///
/// Properties:
/// * [learnerId]
/// * [status]
@BuiltValue()
abstract class BoardingRollCallMarkView
    implements
        Built<BoardingRollCallMarkView, BoardingRollCallMarkViewBuilder> {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'status')
  String get status;

  BoardingRollCallMarkView._();

  factory BoardingRollCallMarkView([
    void updates(BoardingRollCallMarkViewBuilder b),
  ]) = _$BoardingRollCallMarkView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRollCallMarkViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRollCallMarkView> get serializer =>
      _$BoardingRollCallMarkViewSerializer();
}

class _$BoardingRollCallMarkViewSerializer
    implements PrimitiveSerializer<BoardingRollCallMarkView> {
  @override
  final Iterable<Type> types = const [
    BoardingRollCallMarkView,
    _$BoardingRollCallMarkView,
  ];

  @override
  final String wireName = r'BoardingRollCallMarkView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRollCallMarkView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingRollCallMarkView object, {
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
    required BoardingRollCallMarkViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingRollCallMarkView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRollCallMarkViewBuilder();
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
