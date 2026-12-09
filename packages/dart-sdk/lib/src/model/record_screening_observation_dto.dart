//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_screening_observation_dto.g.dart';

/// RecordScreeningObservationDto
///
/// Properties:
/// * [learnerId] - Learner UUID
/// * [intentId] - Client intent id for replay
/// * [protocolId] - Approved protocol identifier
/// * [protocolVersion] - Approved protocol version
/// * [measuredValue] - Measured screening value
/// * [measuredUnit] - Unit of the measured value
@BuiltValue()
abstract class RecordScreeningObservationDto
    implements
        Built<
          RecordScreeningObservationDto,
          RecordScreeningObservationDtoBuilder
        > {
  /// Learner UUID
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Client intent id for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Approved protocol identifier
  @BuiltValueField(wireName: r'protocol_id')
  String get protocolId;

  /// Approved protocol version
  @BuiltValueField(wireName: r'protocol_version')
  num get protocolVersion;

  /// Measured screening value
  @BuiltValueField(wireName: r'measured_value')
  num get measuredValue;

  /// Unit of the measured value
  @BuiltValueField(wireName: r'measured_unit')
  String get measuredUnit;

  RecordScreeningObservationDto._();

  factory RecordScreeningObservationDto([
    void updates(RecordScreeningObservationDtoBuilder b),
  ]) = _$RecordScreeningObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordScreeningObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordScreeningObservationDto> get serializer =>
      _$RecordScreeningObservationDtoSerializer();
}

class _$RecordScreeningObservationDtoSerializer
    implements PrimitiveSerializer<RecordScreeningObservationDto> {
  @override
  final Iterable<Type> types = const [
    RecordScreeningObservationDto,
    _$RecordScreeningObservationDto,
  ];

  @override
  final String wireName = r'RecordScreeningObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordScreeningObservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'protocol_id';
    yield serializers.serialize(
      object.protocolId,
      specifiedType: const FullType(String),
    );
    yield r'protocol_version';
    yield serializers.serialize(
      object.protocolVersion,
      specifiedType: const FullType(num),
    );
    yield r'measured_value';
    yield serializers.serialize(
      object.measuredValue,
      specifiedType: const FullType(num),
    );
    yield r'measured_unit';
    yield serializers.serialize(
      object.measuredUnit,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordScreeningObservationDto object, {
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
    required RecordScreeningObservationDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'protocol_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.protocolId = valueDes;
          break;
        case r'protocol_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.protocolVersion = valueDes;
          break;
        case r'measured_value':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.measuredValue = valueDes;
          break;
        case r'measured_unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.measuredUnit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordScreeningObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordScreeningObservationDtoBuilder();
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
