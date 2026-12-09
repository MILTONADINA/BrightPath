//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_occupancy_observation_view.g.dart';

/// BoardingOccupancyObservationView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [studentId]
/// * [location]
/// * [physicalState]
/// * [observedAt]
/// * [observedBy]
/// * [uncertain]
/// * [intentId]
/// * [effectDigest]
/// * [createdAt]
@BuiltValue()
abstract class BoardingOccupancyObservationView
    implements
        Built<
          BoardingOccupancyObservationView,
          BoardingOccupancyObservationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'location')
  String get location;

  @BuiltValueField(wireName: r'physical_state')
  String get physicalState;

  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  @BuiltValueField(wireName: r'observed_by')
  String get observedBy;

  @BuiltValueField(wireName: r'uncertain')
  bool get uncertain;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effect_digest')
  String get effectDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  BoardingOccupancyObservationView._();

  factory BoardingOccupancyObservationView([
    void updates(BoardingOccupancyObservationViewBuilder b),
  ]) = _$BoardingOccupancyObservationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingOccupancyObservationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingOccupancyObservationView> get serializer =>
      _$BoardingOccupancyObservationViewSerializer();
}

class _$BoardingOccupancyObservationViewSerializer
    implements PrimitiveSerializer<BoardingOccupancyObservationView> {
  @override
  final Iterable<Type> types = const [
    BoardingOccupancyObservationView,
    _$BoardingOccupancyObservationView,
  ];

  @override
  final String wireName = r'BoardingOccupancyObservationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingOccupancyObservationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'location';
    yield serializers.serialize(
      object.location,
      specifiedType: const FullType(String),
    );
    yield r'physical_state';
    yield serializers.serialize(
      object.physicalState,
      specifiedType: const FullType(String),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'observed_by';
    yield serializers.serialize(
      object.observedBy,
      specifiedType: const FullType(String),
    );
    yield r'uncertain';
    yield serializers.serialize(
      object.uncertain,
      specifiedType: const FullType(bool),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effect_digest';
    yield serializers.serialize(
      object.effectDigest,
      specifiedType: const FullType(String),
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
    BoardingOccupancyObservationView object, {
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
    required BoardingOccupancyObservationViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'physical_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.physicalState = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.observedAt = valueDes;
          break;
        case r'observed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.observedBy = valueDes;
          break;
        case r'uncertain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.uncertain = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'effect_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectDigest = valueDes;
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
  BoardingOccupancyObservationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingOccupancyObservationViewBuilder();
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
