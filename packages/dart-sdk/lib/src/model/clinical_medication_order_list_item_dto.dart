//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/clinical_medication_order_content_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_medication_order_list_item_dto.g.dart';

/// ClinicalMedicationOrderListItemDto
///
/// Properties:
/// * [schemaVersion]
/// * [id]
/// * [orderGroupId] - Identity shared by every version
/// * [versionNo]
/// * [createdAt]
/// * [projection]
/// * [clinical] - Present only for the clinical projection
@BuiltValue()
abstract class ClinicalMedicationOrderListItemDto
    implements
        Built<
          ClinicalMedicationOrderListItemDto,
          ClinicalMedicationOrderListItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'schema_version')
  ClinicalMedicationOrderListItemDtoSchemaVersionEnum get schemaVersion;
  // enum schemaVersionEnum {  1,  };

  @BuiltValueField(wireName: r'id')
  String get id;

  /// Identity shared by every version
  @BuiltValueField(wireName: r'order_group_id')
  String get orderGroupId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'projection')
  ClinicalMedicationOrderListItemDtoProjectionEnum get projection;
  // enum projectionEnum {  clinical,  general,  };

  /// Present only for the clinical projection
  @BuiltValueField(wireName: r'clinical')
  ClinicalMedicationOrderContentDto? get clinical;

  ClinicalMedicationOrderListItemDto._();

  factory ClinicalMedicationOrderListItemDto([
    void updates(ClinicalMedicationOrderListItemDtoBuilder b),
  ]) = _$ClinicalMedicationOrderListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalMedicationOrderListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalMedicationOrderListItemDto> get serializer =>
      _$ClinicalMedicationOrderListItemDtoSerializer();
}

class _$ClinicalMedicationOrderListItemDtoSerializer
    implements PrimitiveSerializer<ClinicalMedicationOrderListItemDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalMedicationOrderListItemDto,
    _$ClinicalMedicationOrderListItemDto,
  ];

  @override
  final String wireName = r'ClinicalMedicationOrderListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalMedicationOrderListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(
        ClinicalMedicationOrderListItemDtoSchemaVersionEnum,
      ),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'order_group_id';
    yield serializers.serialize(
      object.orderGroupId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(
        ClinicalMedicationOrderListItemDtoProjectionEnum,
      ),
    );
    yield r'clinical';
    yield object.clinical == null
        ? null
        : serializers.serialize(
            object.clinical,
            specifiedType: const FullType.nullable(
              ClinicalMedicationOrderContentDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalMedicationOrderListItemDto object, {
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
    required ClinicalMedicationOrderListItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalMedicationOrderListItemDtoSchemaVersionEnum,
                    ),
                  )
                  as ClinicalMedicationOrderListItemDtoSchemaVersionEnum;
          result.schemaVersion = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'order_group_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.orderGroupId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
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
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalMedicationOrderListItemDtoProjectionEnum,
                    ),
                  )
                  as ClinicalMedicationOrderListItemDtoProjectionEnum;
          result.projection = valueDes;
          break;
        case r'clinical':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ClinicalMedicationOrderContentDto,
                    ),
                  )
                  as ClinicalMedicationOrderContentDto?;
          if (valueDes == null) continue;
          result.clinical.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalMedicationOrderListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalMedicationOrderListItemDtoBuilder();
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

class ClinicalMedicationOrderListItemDtoSchemaVersionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'1')
  static const ClinicalMedicationOrderListItemDtoSchemaVersionEnum n1 =
      _$clinicalMedicationOrderListItemDtoSchemaVersionEnum_n1;

  static Serializer<ClinicalMedicationOrderListItemDtoSchemaVersionEnum>
  get serializer =>
      _$clinicalMedicationOrderListItemDtoSchemaVersionEnumSerializer;

  const ClinicalMedicationOrderListItemDtoSchemaVersionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalMedicationOrderListItemDtoSchemaVersionEnum>
  get values => _$clinicalMedicationOrderListItemDtoSchemaVersionEnumValues;
  static ClinicalMedicationOrderListItemDtoSchemaVersionEnum valueOf(
    String name,
  ) => _$clinicalMedicationOrderListItemDtoSchemaVersionEnumValueOf(name);
}

class ClinicalMedicationOrderListItemDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clinical')
  static const ClinicalMedicationOrderListItemDtoProjectionEnum clinical =
      _$clinicalMedicationOrderListItemDtoProjectionEnum_clinical;
  @BuiltValueEnumConst(wireName: r'general')
  static const ClinicalMedicationOrderListItemDtoProjectionEnum general =
      _$clinicalMedicationOrderListItemDtoProjectionEnum_general;

  static Serializer<ClinicalMedicationOrderListItemDtoProjectionEnum>
  get serializer =>
      _$clinicalMedicationOrderListItemDtoProjectionEnumSerializer;

  const ClinicalMedicationOrderListItemDtoProjectionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalMedicationOrderListItemDtoProjectionEnum>
  get values => _$clinicalMedicationOrderListItemDtoProjectionEnumValues;
  static ClinicalMedicationOrderListItemDtoProjectionEnum valueOf(
    String name,
  ) => _$clinicalMedicationOrderListItemDtoProjectionEnumValueOf(name);
}
