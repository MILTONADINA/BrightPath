//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_evidence_item_view_dto.g.dart';

/// AdmissionsEvidenceItemViewDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [evidenceRequestId]
/// * [purpose]
/// * [itemVersion]
/// * [receiptState]
/// * [reservationExpiresAt]
/// * [receivedAt]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsEvidenceItemViewDto
    implements
        Built<
          AdmissionsEvidenceItemViewDto,
          AdmissionsEvidenceItemViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'evidence_request_id')
  String get evidenceRequestId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'item_version')
  num get itemVersion;

  @BuiltValueField(wireName: r'receipt_state')
  AdmissionsEvidenceItemViewDtoReceiptStateEnum get receiptState;
  // enum receiptStateEnum {  RESERVED,  RECEIVED,  };

  @BuiltValueField(wireName: r'reservation_expires_at')
  DateTime get reservationExpiresAt;

  @BuiltValueField(wireName: r'received_at')
  DateTime? get receivedAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsEvidenceItemViewDto._();

  factory AdmissionsEvidenceItemViewDto([
    void updates(AdmissionsEvidenceItemViewDtoBuilder b),
  ]) = _$AdmissionsEvidenceItemViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsEvidenceItemViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsEvidenceItemViewDto> get serializer =>
      _$AdmissionsEvidenceItemViewDtoSerializer();
}

class _$AdmissionsEvidenceItemViewDtoSerializer
    implements PrimitiveSerializer<AdmissionsEvidenceItemViewDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsEvidenceItemViewDto,
    _$AdmissionsEvidenceItemViewDto,
  ];

  @override
  final String wireName = r'AdmissionsEvidenceItemViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsEvidenceItemViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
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
      specifiedType: const FullType(
        AdmissionsEvidenceItemViewDtoReceiptStateEnum,
      ),
    );
    yield r'reservation_expires_at';
    yield serializers.serialize(
      object.reservationExpiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'received_at';
    yield object.receivedAt == null
        ? null
        : serializers.serialize(
            object.receivedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    AdmissionsEvidenceItemViewDto object, {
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
    required AdmissionsEvidenceItemViewDtoBuilder result,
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
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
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
                    specifiedType: const FullType(
                      AdmissionsEvidenceItemViewDtoReceiptStateEnum,
                    ),
                  )
                  as AdmissionsEvidenceItemViewDtoReceiptStateEnum;
          result.receiptState = valueDes;
          break;
        case r'reservation_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reservationExpiresAt = valueDes;
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.receivedAt = valueDes;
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
  AdmissionsEvidenceItemViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsEvidenceItemViewDtoBuilder();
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

class AdmissionsEvidenceItemViewDtoReceiptStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const AdmissionsEvidenceItemViewDtoReceiptStateEnum RESERVED =
      _$admissionsEvidenceItemViewDtoReceiptStateEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const AdmissionsEvidenceItemViewDtoReceiptStateEnum RECEIVED =
      _$admissionsEvidenceItemViewDtoReceiptStateEnum_RECEIVED;

  static Serializer<AdmissionsEvidenceItemViewDtoReceiptStateEnum>
  get serializer => _$admissionsEvidenceItemViewDtoReceiptStateEnumSerializer;

  const AdmissionsEvidenceItemViewDtoReceiptStateEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsEvidenceItemViewDtoReceiptStateEnum> get values =>
      _$admissionsEvidenceItemViewDtoReceiptStateEnumValues;
  static AdmissionsEvidenceItemViewDtoReceiptStateEnum valueOf(String name) =>
      _$admissionsEvidenceItemViewDtoReceiptStateEnumValueOf(name);
}
