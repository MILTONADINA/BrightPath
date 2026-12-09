//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_reconciliation_observation_dto.g.dart';

/// BoardingReconciliationObservationDto
///
/// Properties:
/// * [kind] - OCCUPANCY_OBSERVATION, RETURN_ATTEMPT, DEPARTURE_ATTEMPT, DEPARTURE or RETURN
/// * [status]
/// * [observationId]
/// * [observedAt]
/// * [observedBy]
/// * [physicalState] - PRESENT or ABSENT for occupancy observations; otherwise null
/// * [location] - Observed location label for occupancy observations
@BuiltValue()
abstract class BoardingReconciliationObservationDto
    implements
        Built<
          BoardingReconciliationObservationDto,
          BoardingReconciliationObservationDtoBuilder
        > {
  /// OCCUPANCY_OBSERVATION, RETURN_ATTEMPT, DEPARTURE_ATTEMPT, DEPARTURE or RETURN
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'status')
  BoardingReconciliationObservationDtoStatusEnum get status;
  // enum statusEnum {  RECORDED,  NOT_RECORDED,  };

  @BuiltValueField(wireName: r'observation_id')
  String? get observationId;

  @BuiltValueField(wireName: r'observed_at')
  DateTime? get observedAt;

  @BuiltValueField(wireName: r'observed_by')
  String? get observedBy;

  /// PRESENT or ABSENT for occupancy observations; otherwise null
  @BuiltValueField(wireName: r'physical_state')
  String? get physicalState;

  /// Observed location label for occupancy observations
  @BuiltValueField(wireName: r'location')
  String? get location;

  BoardingReconciliationObservationDto._();

  factory BoardingReconciliationObservationDto([
    void updates(BoardingReconciliationObservationDtoBuilder b),
  ]) = _$BoardingReconciliationObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReconciliationObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReconciliationObservationDto> get serializer =>
      _$BoardingReconciliationObservationDtoSerializer();
}

class _$BoardingReconciliationObservationDtoSerializer
    implements PrimitiveSerializer<BoardingReconciliationObservationDto> {
  @override
  final Iterable<Type> types = const [
    BoardingReconciliationObservationDto,
    _$BoardingReconciliationObservationDto,
  ];

  @override
  final String wireName = r'BoardingReconciliationObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReconciliationObservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        BoardingReconciliationObservationDtoStatusEnum,
      ),
    );
    yield r'observation_id';
    yield object.observationId == null
        ? null
        : serializers.serialize(
            object.observationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'observed_at';
    yield object.observedAt == null
        ? null
        : serializers.serialize(
            object.observedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'observed_by';
    yield object.observedBy == null
        ? null
        : serializers.serialize(
            object.observedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'physical_state';
    yield object.physicalState == null
        ? null
        : serializers.serialize(
            object.physicalState,
            specifiedType: const FullType.nullable(String),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReconciliationObservationDto object, {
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
    required BoardingReconciliationObservationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingReconciliationObservationDtoStatusEnum,
                    ),
                  )
                  as BoardingReconciliationObservationDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'observation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.observationId = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.observedAt = valueDes;
          break;
        case r'observed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.observedBy = valueDes;
          break;
        case r'physical_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.physicalState = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingReconciliationObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReconciliationObservationDtoBuilder();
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

class BoardingReconciliationObservationDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECORDED')
  static const BoardingReconciliationObservationDtoStatusEnum RECORDED =
      _$boardingReconciliationObservationDtoStatusEnum_RECORDED;
  @BuiltValueEnumConst(wireName: r'NOT_RECORDED')
  static const BoardingReconciliationObservationDtoStatusEnum NOT_RECORDED =
      _$boardingReconciliationObservationDtoStatusEnum_NOT_RECORDED;

  static Serializer<BoardingReconciliationObservationDtoStatusEnum>
  get serializer => _$boardingReconciliationObservationDtoStatusEnumSerializer;

  const BoardingReconciliationObservationDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<BoardingReconciliationObservationDtoStatusEnum> get values =>
      _$boardingReconciliationObservationDtoStatusEnumValues;
  static BoardingReconciliationObservationDtoStatusEnum valueOf(String name) =>
      _$boardingReconciliationObservationDtoStatusEnumValueOf(name);
}
