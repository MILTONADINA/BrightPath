//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_evidence_file_ref_dto.dart';
import 'package:brightpath_api/src/model/asset_evidence_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_acquisition_dto.g.dart';

/// AssetEvidenceAcquisitionDto
///
/// Properties:
/// * [id]
/// * [assetId]
/// * [organizationId]
/// * [acquisitionRef]
/// * [acquiredOn]
/// * [supplier]
/// * [purchase]
/// * [warrantyExpiry]
/// * [evidence]
/// * [source_]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class AssetEvidenceAcquisitionDto
    implements
        Built<AssetEvidenceAcquisitionDto, AssetEvidenceAcquisitionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'acquisition_ref')
  String? get acquisitionRef;

  @BuiltValueField(wireName: r'acquired_on')
  String? get acquiredOn;

  @BuiltValueField(wireName: r'supplier')
  String? get supplier;

  @BuiltValueField(wireName: r'purchase')
  AssetEvidenceMoneyDto get purchase;

  @BuiltValueField(wireName: r'warranty_expiry')
  String? get warrantyExpiry;

  @BuiltValueField(wireName: r'evidence')
  AssetEvidenceFileRefDto? get evidence;

  @BuiltValueField(wireName: r'source')
  AssetEvidenceAcquisitionDtoSource_Enum get source_;
  // enum source_Enum {  REGISTRATION,  BACKFILL,  };

  @BuiltValueField(wireName: r'created_by')
  String? get createdBy;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  AssetEvidenceAcquisitionDto._();

  factory AssetEvidenceAcquisitionDto([
    void updates(AssetEvidenceAcquisitionDtoBuilder b),
  ]) = _$AssetEvidenceAcquisitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceAcquisitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceAcquisitionDto> get serializer =>
      _$AssetEvidenceAcquisitionDtoSerializer();
}

class _$AssetEvidenceAcquisitionDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceAcquisitionDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceAcquisitionDto,
    _$AssetEvidenceAcquisitionDto,
  ];

  @override
  final String wireName = r'AssetEvidenceAcquisitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceAcquisitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'acquisition_ref';
    yield object.acquisitionRef == null
        ? null
        : serializers.serialize(
            object.acquisitionRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'acquired_on';
    yield object.acquiredOn == null
        ? null
        : serializers.serialize(
            object.acquiredOn,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supplier';
    yield object.supplier == null
        ? null
        : serializers.serialize(
            object.supplier,
            specifiedType: const FullType.nullable(String),
          );
    yield r'purchase';
    yield serializers.serialize(
      object.purchase,
      specifiedType: const FullType(AssetEvidenceMoneyDto),
    );
    yield r'warranty_expiry';
    yield object.warrantyExpiry == null
        ? null
        : serializers.serialize(
            object.warrantyExpiry,
            specifiedType: const FullType.nullable(String),
          );
    yield r'evidence';
    yield object.evidence == null
        ? null
        : serializers.serialize(
            object.evidence,
            specifiedType: const FullType.nullable(AssetEvidenceFileRefDto),
          );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(AssetEvidenceAcquisitionDtoSource_Enum),
    );
    yield r'created_by';
    yield object.createdBy == null
        ? null
        : serializers.serialize(
            object.createdBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetEvidenceAcquisitionDto object, {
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
    required AssetEvidenceAcquisitionDtoBuilder result,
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
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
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
        case r'acquisition_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.acquisitionRef = valueDes;
          break;
        case r'acquired_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.acquiredOn = valueDes;
          break;
        case r'supplier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supplier = valueDes;
          break;
        case r'purchase':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetEvidenceMoneyDto),
                  )
                  as AssetEvidenceMoneyDto;
          result.purchase.replace(valueDes);
          break;
        case r'warranty_expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.warrantyExpiry = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AssetEvidenceFileRefDto,
                    ),
                  )
                  as AssetEvidenceFileRefDto?;
          if (valueDes == null) continue;
          result.evidence.replace(valueDes);
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetEvidenceAcquisitionDtoSource_Enum,
                    ),
                  )
                  as AssetEvidenceAcquisitionDtoSource_Enum;
          result.source_ = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.createdBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  AssetEvidenceAcquisitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceAcquisitionDtoBuilder();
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

class AssetEvidenceAcquisitionDtoSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REGISTRATION')
  static const AssetEvidenceAcquisitionDtoSource_Enum REGISTRATION =
      _$assetEvidenceAcquisitionDtoSourceEnum_REGISTRATION;
  @BuiltValueEnumConst(wireName: r'BACKFILL')
  static const AssetEvidenceAcquisitionDtoSource_Enum BACKFILL =
      _$assetEvidenceAcquisitionDtoSourceEnum_BACKFILL;

  static Serializer<AssetEvidenceAcquisitionDtoSource_Enum> get serializer =>
      _$assetEvidenceAcquisitionDtoSourceEnumSerializer;

  const AssetEvidenceAcquisitionDtoSource_Enum._(String name) : super(name);

  static BuiltSet<AssetEvidenceAcquisitionDtoSource_Enum> get values =>
      _$assetEvidenceAcquisitionDtoSourceEnumValues;
  static AssetEvidenceAcquisitionDtoSource_Enum valueOf(String name) =>
      _$assetEvidenceAcquisitionDtoSourceEnumValueOf(name);
}
