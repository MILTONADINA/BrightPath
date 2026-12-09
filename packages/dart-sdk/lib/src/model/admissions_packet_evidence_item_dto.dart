//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_packet_evidence_item_dto.g.dart';

/// AdmissionsPacketEvidenceItemDto
///
/// Properties:
/// * [id]
/// * [evidenceRequestId]
/// * [purpose] - Approved purpose code, never evidence content
/// * [itemVersion]
/// * [receiptState] - Receipt state only. Never a verification result.
/// * [verificationState] - Latest separate verification fact, or null when none has been recorded
@BuiltValue()
abstract class AdmissionsPacketEvidenceItemDto
    implements
        Built<
          AdmissionsPacketEvidenceItemDto,
          AdmissionsPacketEvidenceItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'evidence_request_id')
  String get evidenceRequestId;

  /// Approved purpose code, never evidence content
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'item_version')
  num get itemVersion;

  /// Receipt state only. Never a verification result.
  @BuiltValueField(wireName: r'receipt_state')
  String get receiptState;

  /// Latest separate verification fact, or null when none has been recorded
  @BuiltValueField(wireName: r'verification_state')
  String? get verificationState;

  AdmissionsPacketEvidenceItemDto._();

  factory AdmissionsPacketEvidenceItemDto([
    void updates(AdmissionsPacketEvidenceItemDtoBuilder b),
  ]) = _$AdmissionsPacketEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsPacketEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsPacketEvidenceItemDto> get serializer =>
      _$AdmissionsPacketEvidenceItemDtoSerializer();
}

class _$AdmissionsPacketEvidenceItemDtoSerializer
    implements PrimitiveSerializer<AdmissionsPacketEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsPacketEvidenceItemDto,
    _$AdmissionsPacketEvidenceItemDto,
  ];

  @override
  final String wireName = r'AdmissionsPacketEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsPacketEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'evidence_request_id';
    yield serializers.serialize(
      object.evidenceRequestId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'item_version';
    yield serializers.serialize(
      object.itemVersion,
      specifiedType: const FullType(num),
    );
    yield r'receipt_state';
    yield serializers.serialize(
      object.receiptState,
      specifiedType: const FullType(String),
    );
    yield r'verification_state';
    yield object.verificationState == null
        ? null
        : serializers.serialize(
            object.verificationState,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsPacketEvidenceItemDto object, {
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
    required AdmissionsPacketEvidenceItemDtoBuilder result,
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
        case r'evidence_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRequestId = valueDes;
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
        case r'item_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.itemVersion = valueDes;
          break;
        case r'receipt_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptState = valueDes;
          break;
        case r'verification_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.verificationState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsPacketEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsPacketEvidenceItemDtoBuilder();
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
