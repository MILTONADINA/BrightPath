//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_correction_row_dto.g.dart';

/// AssetJourneyDisposalCorrectionRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [disposalId]
/// * [kind]
/// * [classification]
/// * [valueAmount] - Exact decimal serialised as a JSON string
/// * [valueCurrency]
/// * [accountingRef]
/// * [reason]
/// * [actorId]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyDisposalCorrectionRowDto
    implements
        Built<
          AssetJourneyDisposalCorrectionRowDto,
          AssetJourneyDisposalCorrectionRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'disposal_id')
  String get disposalId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'classification')
  String? get classification;

  /// Exact decimal serialised as a JSON string
  @BuiltValueField(wireName: r'value_amount')
  String? get valueAmount;

  @BuiltValueField(wireName: r'value_currency')
  String? get valueCurrency;

  @BuiltValueField(wireName: r'accounting_ref')
  String get accountingRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyDisposalCorrectionRowDto._();

  factory AssetJourneyDisposalCorrectionRowDto([
    void updates(AssetJourneyDisposalCorrectionRowDtoBuilder b),
  ]) = _$AssetJourneyDisposalCorrectionRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalCorrectionRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalCorrectionRowDto> get serializer =>
      _$AssetJourneyDisposalCorrectionRowDtoSerializer();
}

class _$AssetJourneyDisposalCorrectionRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalCorrectionRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalCorrectionRowDto,
    _$AssetJourneyDisposalCorrectionRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalCorrectionRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalCorrectionRowDto object, {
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
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'classification';
    yield object.classification == null
        ? null
        : serializers.serialize(
            object.classification,
            specifiedType: const FullType.nullable(String),
          );
    yield r'value_amount';
    yield object.valueAmount == null
        ? null
        : serializers.serialize(
            object.valueAmount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'value_currency';
    yield object.valueCurrency == null
        ? null
        : serializers.serialize(
            object.valueCurrency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'accounting_ref';
    yield serializers.serialize(
      object.accountingRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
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
    AssetJourneyDisposalCorrectionRowDto object, {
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
    required AssetJourneyDisposalCorrectionRowDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classification = valueDes;
          break;
        case r'value_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.valueAmount = valueDes;
          break;
        case r'value_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.valueCurrency = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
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
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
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
  AssetJourneyDisposalCorrectionRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalCorrectionRowDtoBuilder();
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
