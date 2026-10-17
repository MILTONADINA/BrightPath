//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'emergency_reconciled_response_dto.g.dart';

/// EmergencyReconciledResponseDto
///
/// Properties:
/// * [requestId]
/// * [replayed]
@BuiltValue()
abstract class EmergencyReconciledResponseDto
    implements
        Built<
          EmergencyReconciledResponseDto,
          EmergencyReconciledResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'request_id')
  JsonObject? get requestId;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  EmergencyReconciledResponseDto._();

  factory EmergencyReconciledResponseDto([
    void updates(EmergencyReconciledResponseDtoBuilder b),
  ]) = _$EmergencyReconciledResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmergencyReconciledResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmergencyReconciledResponseDto> get serializer =>
      _$EmergencyReconciledResponseDtoSerializer();
}

class _$EmergencyReconciledResponseDtoSerializer
    implements PrimitiveSerializer<EmergencyReconciledResponseDto> {
  @override
  final Iterable<Type> types = const [
    EmergencyReconciledResponseDto,
    _$EmergencyReconciledResponseDto,
  ];

  @override
  final String wireName = r'EmergencyReconciledResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmergencyReconciledResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'request_id';
    yield object.requestId == null
        ? null
        : serializers.serialize(
            object.requestId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmergencyReconciledResponseDto object, {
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
    required EmergencyReconciledResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'request_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.requestId = valueDes;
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
  EmergencyReconciledResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmergencyReconciledResponseDtoBuilder();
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
