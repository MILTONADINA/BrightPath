//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_occupancy_dto.g.dart';

/// RecordOccupancyDto
///
/// Properties:
/// * [learnerId] - Learner observed
/// * [location] - Where the learner was observed (e.g. \"Hall A - room 3\")
/// * [physicalState] - Observed physical state
/// * [observedAt] - When the learner was observed (ISO 8601)
/// * [intentId] - Client-generated idempotency key for this observation
@BuiltValue()
abstract class RecordOccupancyDto
    implements Built<RecordOccupancyDto, RecordOccupancyDtoBuilder> {
  /// Learner observed
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Where the learner was observed (e.g. \"Hall A - room 3\")
  @BuiltValueField(wireName: r'location')
  String get location;

  /// Observed physical state
  @BuiltValueField(wireName: r'physical_state')
  RecordOccupancyDtoPhysicalStateEnum get physicalState;
  // enum physicalStateEnum {  PRESENT,  ABSENT,  };

  /// When the learner was observed (ISO 8601)
  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  /// Client-generated idempotency key for this observation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordOccupancyDto._();

  factory RecordOccupancyDto([void updates(RecordOccupancyDtoBuilder b)]) =
      _$RecordOccupancyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordOccupancyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordOccupancyDto> get serializer =>
      _$RecordOccupancyDtoSerializer();
}

class _$RecordOccupancyDtoSerializer
    implements PrimitiveSerializer<RecordOccupancyDto> {
  @override
  final Iterable<Type> types = const [RecordOccupancyDto, _$RecordOccupancyDto];

  @override
  final String wireName = r'RecordOccupancyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordOccupancyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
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
      specifiedType: const FullType(RecordOccupancyDtoPhysicalStateEnum),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordOccupancyDto object, {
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
    required RecordOccupancyDtoBuilder result,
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
                    specifiedType: const FullType(
                      RecordOccupancyDtoPhysicalStateEnum,
                    ),
                  )
                  as RecordOccupancyDtoPhysicalStateEnum;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordOccupancyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordOccupancyDtoBuilder();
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

class RecordOccupancyDtoPhysicalStateEnum extends EnumClass {
  /// Observed physical state
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const RecordOccupancyDtoPhysicalStateEnum PRESENT =
      _$recordOccupancyDtoPhysicalStateEnum_PRESENT;

  /// Observed physical state
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const RecordOccupancyDtoPhysicalStateEnum ABSENT =
      _$recordOccupancyDtoPhysicalStateEnum_ABSENT;

  static Serializer<RecordOccupancyDtoPhysicalStateEnum> get serializer =>
      _$recordOccupancyDtoPhysicalStateEnumSerializer;

  const RecordOccupancyDtoPhysicalStateEnum._(String name) : super(name);

  static BuiltSet<RecordOccupancyDtoPhysicalStateEnum> get values =>
      _$recordOccupancyDtoPhysicalStateEnumValues;
  static RecordOccupancyDtoPhysicalStateEnum valueOf(String name) =>
      _$recordOccupancyDtoPhysicalStateEnumValueOf(name);
}
