//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guard_round_recorded.g.dart';

/// GuardRoundRecorded
///
/// Properties:
/// * [id]
/// * [replayed]
@BuiltValue()
abstract class GuardRoundRecorded
    implements Built<GuardRoundRecorded, GuardRoundRecordedBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  GuardRoundRecorded._();

  factory GuardRoundRecorded([void updates(GuardRoundRecordedBuilder b)]) =
      _$GuardRoundRecorded;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardRoundRecordedBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardRoundRecorded> get serializer =>
      _$GuardRoundRecordedSerializer();
}

class _$GuardRoundRecordedSerializer
    implements PrimitiveSerializer<GuardRoundRecorded> {
  @override
  final Iterable<Type> types = const [GuardRoundRecorded, _$GuardRoundRecorded];

  @override
  final String wireName = r'GuardRoundRecorded';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardRoundRecorded object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    GuardRoundRecorded object, {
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
    required GuardRoundRecordedBuilder result,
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
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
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
  GuardRoundRecorded deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardRoundRecordedBuilder();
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
