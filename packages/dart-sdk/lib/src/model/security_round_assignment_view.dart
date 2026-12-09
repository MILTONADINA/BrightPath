//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_round_assignment_view.g.dart';

/// SecurityRoundAssignmentView
///
/// Properties:
/// * [id]
/// * [roundId]
/// * [windowStart]
/// * [windowEnd]
/// * [requiredCheckpoints]
/// * [createdAt]
@BuiltValue()
abstract class SecurityRoundAssignmentView
    implements
        Built<SecurityRoundAssignmentView, SecurityRoundAssignmentViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'round_id')
  String get roundId;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'required_checkpoints')
  BuiltList<String> get requiredCheckpoints;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  SecurityRoundAssignmentView._();

  factory SecurityRoundAssignmentView([
    void updates(SecurityRoundAssignmentViewBuilder b),
  ]) = _$SecurityRoundAssignmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityRoundAssignmentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityRoundAssignmentView> get serializer =>
      _$SecurityRoundAssignmentViewSerializer();
}

class _$SecurityRoundAssignmentViewSerializer
    implements PrimitiveSerializer<SecurityRoundAssignmentView> {
  @override
  final Iterable<Type> types = const [
    SecurityRoundAssignmentView,
    _$SecurityRoundAssignmentView,
  ];

  @override
  final String wireName = r'SecurityRoundAssignmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityRoundAssignmentView object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityRoundAssignmentView object, {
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
    required SecurityRoundAssignmentViewBuilder result,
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
        case r'round_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roundId = valueDes;
          break;
        case r'window_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'required_checkpoints':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requiredCheckpoints.replace(valueDes);
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityRoundAssignmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityRoundAssignmentViewBuilder();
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
