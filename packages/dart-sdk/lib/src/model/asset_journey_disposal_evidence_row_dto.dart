//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_evidence_row_dto.g.dart';

/// AssetJourneyDisposalEvidenceRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [disposalId]
/// * [evidenceKind]
/// * [evidenceRef]
/// * [proceedsAmount] - Exact decimal serialised as a JSON string
/// * [proceedsCurrency]
/// * [accountingRef]
/// * [recordedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyDisposalEvidenceRowDto
    implements
        Built<
          AssetJourneyDisposalEvidenceRowDto,
          AssetJourneyDisposalEvidenceRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'disposal_id')
  String get disposalId;

  @BuiltValueField(wireName: r'evidence_kind')
  String get evidenceKind;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  /// Exact decimal serialised as a JSON string
  @BuiltValueField(wireName: r'proceeds_amount')
  String? get proceedsAmount;

  @BuiltValueField(wireName: r'proceeds_currency')
  String? get proceedsCurrency;

  @BuiltValueField(wireName: r'accounting_ref')
  String get accountingRef;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyDisposalEvidenceRowDto._();

  factory AssetJourneyDisposalEvidenceRowDto([
    void updates(AssetJourneyDisposalEvidenceRowDtoBuilder b),
  ]) = _$AssetJourneyDisposalEvidenceRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalEvidenceRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalEvidenceRowDto> get serializer =>
      _$AssetJourneyDisposalEvidenceRowDtoSerializer();
}

class _$AssetJourneyDisposalEvidenceRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalEvidenceRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalEvidenceRowDto,
    _$AssetJourneyDisposalEvidenceRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalEvidenceRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalEvidenceRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'disposal_id';
    yield serializers.serialize(
      object.disposalId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_kind';
    yield serializers.serialize(
      object.evidenceKind,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'proceeds_amount';
    yield object.proceedsAmount == null
        ? null
        : serializers.serialize(
            object.proceedsAmount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'proceeds_currency';
    yield object.proceedsCurrency == null
        ? null
        : serializers.serialize(
            object.proceedsCurrency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'accounting_ref';
    yield serializers.serialize(
      object.accountingRef,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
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
    AssetJourneyDisposalEvidenceRowDto object, {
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
    required AssetJourneyDisposalEvidenceRowDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'disposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disposalId = valueDes;
          break;
        case r'evidence_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'proceeds_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.proceedsAmount = valueDes;
          break;
        case r'proceeds_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.proceedsCurrency = valueDes;
          break;
        case r'accounting_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingRef = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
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
  AssetJourneyDisposalEvidenceRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalEvidenceRowDtoBuilder();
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
