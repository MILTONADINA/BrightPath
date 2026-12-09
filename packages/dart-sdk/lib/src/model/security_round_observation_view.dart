//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_round_observation_view.g.dart';

/// SecurityRoundObservationView
///
/// Properties:
/// * [id]
/// * [roundId]
/// * [checkpoint]
/// * [capturedAt]
/// * [syncedAt]
/// * [locationPresent]
/// * [late_]
/// * [status]
@BuiltValue()
abstract class SecurityRoundObservationView
    implements
        Built<
          SecurityRoundObservationView,
          SecurityRoundObservationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'round_id')
  String get roundId;

  @BuiltValueField(wireName: r'checkpoint')
  String get checkpoint;

  @BuiltValueField(wireName: r'captured_at')
  DateTime get capturedAt;

  @BuiltValueField(wireName: r'synced_at')
  DateTime get syncedAt;

  @BuiltValueField(wireName: r'location_present')
  bool get locationPresent;

  @BuiltValueField(wireName: r'late')
  bool get late_;

  @BuiltValueField(wireName: r'status')
  String get status;

  SecurityRoundObservationView._();

  factory SecurityRoundObservationView([
    void updates(SecurityRoundObservationViewBuilder b),
  ]) = _$SecurityRoundObservationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityRoundObservationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityRoundObservationView> get serializer =>
      _$SecurityRoundObservationViewSerializer();
}

class _$SecurityRoundObservationViewSerializer
    implements PrimitiveSerializer<SecurityRoundObservationView> {
  @override
  final Iterable<Type> types = const [
    SecurityRoundObservationView,
    _$SecurityRoundObservationView,
  ];

  @override
  final String wireName = r'SecurityRoundObservationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityRoundObservationView object, {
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
    yield r'checkpoint';
    yield serializers.serialize(
      object.checkpoint,
      specifiedType: const FullType(String),
    );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'synced_at';
    yield serializers.serialize(
      object.syncedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'location_present';
    yield serializers.serialize(
      object.locationPresent,
      specifiedType: const FullType(bool),
    );
    yield r'late';
    yield serializers.serialize(
      object.late_,
      specifiedType: const FullType(bool),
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
    SecurityRoundObservationView object, {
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
    required SecurityRoundObservationViewBuilder result,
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
        case r'checkpoint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkpoint = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAt = valueDes;
          break;
        case r'synced_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.syncedAt = valueDes;
          break;
        case r'location_present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.locationPresent = valueDes;
          break;
        case r'late':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.late_ = valueDes;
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
  SecurityRoundObservationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityRoundObservationViewBuilder();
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
