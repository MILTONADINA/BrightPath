//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_appointment_end_dto.g.dart';

/// InstitutionModelAppointmentEndDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency).
/// * [endReason]
@BuiltValue()
abstract class InstitutionModelAppointmentEndDto
    implements
        Built<
          InstitutionModelAppointmentEndDto,
          InstitutionModelAppointmentEndDtoBuilder
        > {
  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'end_reason')
  String get endReason;

  InstitutionModelAppointmentEndDto._();

  factory InstitutionModelAppointmentEndDto([
    void updates(InstitutionModelAppointmentEndDtoBuilder b),
  ]) = _$InstitutionModelAppointmentEndDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAppointmentEndDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAppointmentEndDto> get serializer =>
      _$InstitutionModelAppointmentEndDtoSerializer();
}

class _$InstitutionModelAppointmentEndDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAppointmentEndDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAppointmentEndDto,
    _$InstitutionModelAppointmentEndDto,
  ];

  @override
  final String wireName = r'InstitutionModelAppointmentEndDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAppointmentEndDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'end_reason';
    yield serializers.serialize(
      object.endReason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAppointmentEndDto object, {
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
    required InstitutionModelAppointmentEndDtoBuilder result,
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
        case r'end_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelAppointmentEndDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAppointmentEndDtoBuilder();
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
