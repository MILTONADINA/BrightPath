//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_join_view.g.dart';

/// TertiaryWaitlistJoinView
///
/// Properties:
/// * [id]
/// * [caseId]
/// * [priorityRank]
/// * [state]
/// * [replayed]
@BuiltValue()
abstract class TertiaryWaitlistJoinView
    implements
        Built<TertiaryWaitlistJoinView, TertiaryWaitlistJoinViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'priority_rank')
  int get priorityRank;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryWaitlistJoinView._();

  factory TertiaryWaitlistJoinView([
    void updates(TertiaryWaitlistJoinViewBuilder b),
  ]) = _$TertiaryWaitlistJoinView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistJoinViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistJoinView> get serializer =>
      _$TertiaryWaitlistJoinViewSerializer();
}

class _$TertiaryWaitlistJoinViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistJoinView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistJoinView,
    _$TertiaryWaitlistJoinView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistJoinView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistJoinView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'priority_rank';
    yield serializers.serialize(
      object.priorityRank,
      specifiedType: const FullType(int),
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
    TertiaryWaitlistJoinView object, {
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
    required TertiaryWaitlistJoinViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'priority_rank':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.priorityRank = valueDes;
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
  TertiaryWaitlistJoinView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistJoinViewBuilder();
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
