//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_venue_evidence_dto.g.dart';

/// RecordVenueEvidenceDto
///
/// Properties:
/// * [evidenceKind] - Evidence kind
/// * [evidenceRef] - Inspection or certificate reference
/// * [validFrom] - Evidence valid from (ISO 8601 instant)
/// * [validUntil] - Evidence valid until (ISO 8601 instant, exclusive)
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordVenueEvidenceDto
    implements Built<RecordVenueEvidenceDto, RecordVenueEvidenceDtoBuilder> {
  /// Evidence kind
  @BuiltValueField(wireName: r'evidence_kind')
  RecordVenueEvidenceDtoEvidenceKindEnum get evidenceKind;
  // enum evidenceKindEnum {  accessibility,  safety_inspection,  power,  equipment,  };

  /// Inspection or certificate reference
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  /// Evidence valid from (ISO 8601 instant)
  @BuiltValueField(wireName: r'valid_from')
  String get validFrom;

  /// Evidence valid until (ISO 8601 instant, exclusive)
  @BuiltValueField(wireName: r'valid_until')
  String get validUntil;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordVenueEvidenceDto._();

  factory RecordVenueEvidenceDto([
    void updates(RecordVenueEvidenceDtoBuilder b),
  ]) = _$RecordVenueEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordVenueEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordVenueEvidenceDto> get serializer =>
      _$RecordVenueEvidenceDtoSerializer();
}

class _$RecordVenueEvidenceDtoSerializer
    implements PrimitiveSerializer<RecordVenueEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    RecordVenueEvidenceDto,
    _$RecordVenueEvidenceDto,
  ];

  @override
  final String wireName = r'RecordVenueEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordVenueEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evidence_kind';
    yield serializers.serialize(
      object.evidenceKind,
      specifiedType: const FullType(RecordVenueEvidenceDtoEvidenceKindEnum),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(String),
    );
    yield r'valid_until';
    yield serializers.serialize(
      object.validUntil,
      specifiedType: const FullType(String),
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
    RecordVenueEvidenceDto object, {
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
    required RecordVenueEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evidence_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordVenueEvidenceDtoEvidenceKindEnum,
                    ),
                  )
                  as RecordVenueEvidenceDtoEvidenceKindEnum;
          result.evidenceKind = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.validFrom = valueDes;
          break;
        case r'valid_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.validUntil = valueDes;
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
  RecordVenueEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordVenueEvidenceDtoBuilder();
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

class RecordVenueEvidenceDtoEvidenceKindEnum extends EnumClass {
  /// Evidence kind
  @BuiltValueEnumConst(wireName: r'accessibility')
  static const RecordVenueEvidenceDtoEvidenceKindEnum accessibility =
      _$recordVenueEvidenceDtoEvidenceKindEnum_accessibility;

  /// Evidence kind
  @BuiltValueEnumConst(wireName: r'safety_inspection')
  static const RecordVenueEvidenceDtoEvidenceKindEnum safetyInspection =
      _$recordVenueEvidenceDtoEvidenceKindEnum_safetyInspection;

  /// Evidence kind
  @BuiltValueEnumConst(wireName: r'power')
  static const RecordVenueEvidenceDtoEvidenceKindEnum power =
      _$recordVenueEvidenceDtoEvidenceKindEnum_power;

  /// Evidence kind
  @BuiltValueEnumConst(wireName: r'equipment')
  static const RecordVenueEvidenceDtoEvidenceKindEnum equipment =
      _$recordVenueEvidenceDtoEvidenceKindEnum_equipment;

  static Serializer<RecordVenueEvidenceDtoEvidenceKindEnum> get serializer =>
      _$recordVenueEvidenceDtoEvidenceKindEnumSerializer;

  const RecordVenueEvidenceDtoEvidenceKindEnum._(String name) : super(name);

  static BuiltSet<RecordVenueEvidenceDtoEvidenceKindEnum> get values =>
      _$recordVenueEvidenceDtoEvidenceKindEnumValues;
  static RecordVenueEvidenceDtoEvidenceKindEnum valueOf(String name) =>
      _$recordVenueEvidenceDtoEvidenceKindEnumValueOf(name);
}
