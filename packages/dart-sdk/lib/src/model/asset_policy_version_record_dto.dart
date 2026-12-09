//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_policy_version_record_dto.g.dart';

/// AssetPolicyVersionRecordDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [categoryId]
/// * [classCode]
/// * [versionNo]
/// * [measureUnit]
/// * [valuationCurrency]
/// * [maintenanceRule]
/// * [dataClass]
/// * [accountingPolicyRef]
/// * [accountingPolicyVersionId]
/// * [effectiveFrom] - Calendar date (UTC midnight)
/// * [effectiveTo] - Calendar date (UTC midnight); null when open-ended
/// * [intentId]
/// * [intentDigest]
/// * [publishedBy]
/// * [createdAt]
@BuiltValue()
abstract class AssetPolicyVersionRecordDto
    implements
        Built<AssetPolicyVersionRecordDto, AssetPolicyVersionRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'category_id')
  String get categoryId;

  @BuiltValueField(wireName: r'class_code')
  String get classCode;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'measure_unit')
  String get measureUnit;

  @BuiltValueField(wireName: r'valuation_currency')
  String get valuationCurrency;

  @BuiltValueField(wireName: r'maintenance_rule')
  String get maintenanceRule;

  @BuiltValueField(wireName: r'data_class')
  String get dataClass;

  @BuiltValueField(wireName: r'accounting_policy_ref')
  String get accountingPolicyRef;

  @BuiltValueField(wireName: r'accounting_policy_version_id')
  String? get accountingPolicyVersionId;

  /// Calendar date (UTC midnight)
  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Calendar date (UTC midnight); null when open-ended
  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetPolicyVersionRecordDto._();

  factory AssetPolicyVersionRecordDto([
    void updates(AssetPolicyVersionRecordDtoBuilder b),
  ]) = _$AssetPolicyVersionRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetPolicyVersionRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetPolicyVersionRecordDto> get serializer =>
      _$AssetPolicyVersionRecordDtoSerializer();
}

class _$AssetPolicyVersionRecordDtoSerializer
    implements PrimitiveSerializer<AssetPolicyVersionRecordDto> {
  @override
  final Iterable<Type> types = const [
    AssetPolicyVersionRecordDto,
    _$AssetPolicyVersionRecordDto,
  ];

  @override
  final String wireName = r'AssetPolicyVersionRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetPolicyVersionRecordDto object, {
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
    yield r'category_id';
    yield serializers.serialize(
      object.categoryId,
      specifiedType: const FullType(String),
    );
    yield r'class_code';
    yield serializers.serialize(
      object.classCode,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'measure_unit';
    yield serializers.serialize(
      object.measureUnit,
      specifiedType: const FullType(String),
    );
    yield r'valuation_currency';
    yield serializers.serialize(
      object.valuationCurrency,
      specifiedType: const FullType(String),
    );
    yield r'maintenance_rule';
    yield serializers.serialize(
      object.maintenanceRule,
      specifiedType: const FullType(String),
    );
    yield r'data_class';
    yield serializers.serialize(
      object.dataClass,
      specifiedType: const FullType(String),
    );
    yield r'accounting_policy_ref';
    yield serializers.serialize(
      object.accountingPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'accounting_policy_version_id';
    yield object.accountingPolicyVersionId == null
        ? null
        : serializers.serialize(
            object.accountingPolicyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
      specifiedType: const FullType(String),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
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
    AssetPolicyVersionRecordDto object, {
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
    required AssetPolicyVersionRecordDtoBuilder result,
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
        case r'category_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.categoryId = valueDes;
          break;
        case r'class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classCode = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'measure_unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.measureUnit = valueDes;
          break;
        case r'valuation_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valuationCurrency = valueDes;
          break;
        case r'maintenance_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maintenanceRule = valueDes;
          break;
        case r'data_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dataClass = valueDes;
          break;
        case r'accounting_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingPolicyRef = valueDes;
          break;
        case r'accounting_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.accountingPolicyVersionId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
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
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedBy = valueDes;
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
  AssetPolicyVersionRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetPolicyVersionRecordDtoBuilder();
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
