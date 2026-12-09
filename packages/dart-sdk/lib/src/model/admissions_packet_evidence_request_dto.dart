//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_packet_evidence_request_dto.g.dart';

/// AdmissionsPacketEvidenceRequestDto
///
/// Properties:
/// * [id]
/// * [purpose] - Approved purpose code, never evidence content
/// * [deliveryState] - Request delivery state; never a verification result
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsPacketEvidenceRequestDto
    implements
        Built<
          AdmissionsPacketEvidenceRequestDto,
          AdmissionsPacketEvidenceRequestDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Approved purpose code, never evidence content
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Request delivery state; never a verification result
  @BuiltValueField(wireName: r'delivery_state')
  String get deliveryState;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsPacketEvidenceRequestDto._();

  factory AdmissionsPacketEvidenceRequestDto([
    void updates(AdmissionsPacketEvidenceRequestDtoBuilder b),
  ]) = _$AdmissionsPacketEvidenceRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsPacketEvidenceRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsPacketEvidenceRequestDto> get serializer =>
      _$AdmissionsPacketEvidenceRequestDtoSerializer();
}

class _$AdmissionsPacketEvidenceRequestDtoSerializer
    implements PrimitiveSerializer<AdmissionsPacketEvidenceRequestDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsPacketEvidenceRequestDto,
    _$AdmissionsPacketEvidenceRequestDto,
  ];

  @override
  final String wireName = r'AdmissionsPacketEvidenceRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsPacketEvidenceRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'delivery_state';
    yield serializers.serialize(
      object.deliveryState,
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
    AdmissionsPacketEvidenceRequestDto object, {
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
    required AdmissionsPacketEvidenceRequestDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'delivery_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryState = valueDes;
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
  AdmissionsPacketEvidenceRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsPacketEvidenceRequestDtoBuilder();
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
