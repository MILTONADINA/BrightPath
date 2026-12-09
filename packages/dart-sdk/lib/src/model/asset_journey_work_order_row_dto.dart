//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_work_order_part_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_work_order_row_dto.g.dart';

/// AssetJourneyWorkOrderRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [assetId]
/// * [faultId]
/// * [issuedBy]
/// * [performerId]
/// * [parts] - jsonb: the validated parts list as submitted
/// * [costAmount] - Exact decimal serialised as a JSON string
/// * [costCurrency]
/// * [evidenceRef]
/// * [resolution]
/// * [state]
/// * [version]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyWorkOrderRowDto
    implements
        Built<AssetJourneyWorkOrderRowDto, AssetJourneyWorkOrderRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'fault_id')
  String get faultId;

  @BuiltValueField(wireName: r'issued_by')
  String get issuedBy;

  @BuiltValueField(wireName: r'performer_id')
  String get performerId;

  /// jsonb: the validated parts list as submitted
  @BuiltValueField(wireName: r'parts')
  BuiltList<AssetJourneyWorkOrderPartRowDto> get parts;

  /// Exact decimal serialised as a JSON string
  @BuiltValueField(wireName: r'cost_amount')
  String get costAmount;

  @BuiltValueField(wireName: r'cost_currency')
  String get costCurrency;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'resolution')
  String? get resolution;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyWorkOrderRowDto._();

  factory AssetJourneyWorkOrderRowDto([
    void updates(AssetJourneyWorkOrderRowDtoBuilder b),
  ]) = _$AssetJourneyWorkOrderRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyWorkOrderRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyWorkOrderRowDto> get serializer =>
      _$AssetJourneyWorkOrderRowDtoSerializer();
}

class _$AssetJourneyWorkOrderRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyWorkOrderRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyWorkOrderRowDto,
    _$AssetJourneyWorkOrderRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyWorkOrderRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyWorkOrderRowDto object, {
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
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'fault_id';
    yield serializers.serialize(
      object.faultId,
      specifiedType: const FullType(String),
    );
    yield r'issued_by';
    yield serializers.serialize(
      object.issuedBy,
      specifiedType: const FullType(String),
    );
    yield r'performer_id';
    yield serializers.serialize(
      object.performerId,
      specifiedType: const FullType(String),
    );
    yield r'parts';
    yield serializers.serialize(
      object.parts,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyWorkOrderPartRowDto),
      ]),
    );
    yield r'cost_amount';
    yield serializers.serialize(
      object.costAmount,
      specifiedType: const FullType(String),
    );
    yield r'cost_currency';
    yield serializers.serialize(
      object.costCurrency,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'resolution';
    yield object.resolution == null
        ? null
        : serializers.serialize(
            object.resolution,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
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
    AssetJourneyWorkOrderRowDto object, {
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
    required AssetJourneyWorkOrderRowDtoBuilder result,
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
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'fault_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.faultId = valueDes;
          break;
        case r'issued_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuedBy = valueDes;
          break;
        case r'performer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.performerId = valueDes;
          break;
        case r'parts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyWorkOrderPartRowDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyWorkOrderPartRowDto>;
          result.parts.replace(valueDes);
          break;
        case r'cost_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.costAmount = valueDes;
          break;
        case r'cost_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.costCurrency = valueDes;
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
        case r'resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.resolution = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
  AssetJourneyWorkOrderRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyWorkOrderRowDtoBuilder();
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
