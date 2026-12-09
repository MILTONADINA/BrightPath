//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_screening_observation_dto.g.dart';

/// CorrectScreeningObservationDto
///
/// Properties:
/// * [intentId] - Client intent id for replay
/// * [protocolId] - Approved protocol identifier
/// * [protocolVersion] - Approved protocol version
/// * [measuredValue] - Measured screening value
/// * [measuredUnit] - Unit of the measured value
/// * [baseVersionNo] - Version the correction is based on
@BuiltValue()
abstract class CorrectScreeningObservationDto
    implements
        Built<
          CorrectScreeningObservationDto,
          CorrectScreeningObservationDtoBuilder
        > {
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

  /// Version the correction is based on
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  CorrectScreeningObservationDto._();

  factory CorrectScreeningObservationDto([
    void updates(CorrectScreeningObservationDtoBuilder b),
  ]) = _$CorrectScreeningObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectScreeningObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectScreeningObservationDto> get serializer =>
      _$CorrectScreeningObservationDtoSerializer();
}

class _$CorrectScreeningObservationDtoSerializer
    implements PrimitiveSerializer<CorrectScreeningObservationDto> {
  @override
  final Iterable<Type> types = const [
    CorrectScreeningObservationDto,
    _$CorrectScreeningObservationDto,
  ];

  @override
  final String wireName = r'CorrectScreeningObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectScreeningObservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectScreeningObservationDto object, {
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
    required CorrectScreeningObservationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectScreeningObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectScreeningObservationDtoBuilder();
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
