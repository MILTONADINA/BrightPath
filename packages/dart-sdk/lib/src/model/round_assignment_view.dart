//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_assignment_view.g.dart';

/// RoundAssignmentView
///
/// Properties:
/// * [id]
/// * [roundId]
/// * [officerId]
/// * [windowStart]
/// * [windowEnd]
/// * [requiredCheckpoints]
/// * [createdAt]
/// * [revoked]
@BuiltValue()
abstract class RoundAssignmentView
    implements Built<RoundAssignmentView, RoundAssignmentViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'round_id')
  String get roundId;

  @BuiltValueField(wireName: r'officer_id')
  String get officerId;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'required_checkpoints')
  BuiltList<String> get requiredCheckpoints;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'revoked')
  bool get revoked;

  RoundAssignmentView._();

  factory RoundAssignmentView([void updates(RoundAssignmentViewBuilder b)]) =
      _$RoundAssignmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundAssignmentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundAssignmentView> get serializer =>
      _$RoundAssignmentViewSerializer();
}

class _$RoundAssignmentViewSerializer
    implements PrimitiveSerializer<RoundAssignmentView> {
  @override
  final Iterable<Type> types = const [
    RoundAssignmentView,
    _$RoundAssignmentView
  ];

  @override
  final String wireName = r'RoundAssignmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundAssignmentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'round_id';
    yield serializers.serialize(
      object.roundId,
      specifiedType: const FullType(String),
    );
    yield r'officer_id';
    yield serializers.serialize(
      object.officerId,
      specifiedType: const FullType(String),
    );
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'required_checkpoints';
    yield serializers.serialize(
      object.requiredCheckpoints,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'revoked';
    yield serializers.serialize(
      object.revoked,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundAssignmentView object, {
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
    required RoundAssignmentViewBuilder result,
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
        case r'round_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roundId = valueDes;
          break;
        case r'officer_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.officerId = valueDes;
          break;
        case r'window_start':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'required_checkpoints':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredCheckpoints.replace(valueDes);
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'revoked':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.revoked = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoundAssignmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundAssignmentViewBuilder();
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
