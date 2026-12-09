//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/clinical_medication_order_content_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_detail_medication_order_dto.g.dart';

/// ClinicalDetailMedicationOrderDto
///
/// Properties:
/// * [schemaVersion]
/// * [id] - This order version row
/// * [orderGroupId] - Identity shared by every version
/// * [learnerId] - The exact learner
/// * [versionNo] - Version number of this row
/// * [prescriberId] - The authorized prescriber
/// * [createdAt]
/// * [currentOrderId] - The current (newest) version row of this order group. An administration binds to this id and current_version_no; any other version is refused as stale (US-07.4).
/// * [currentVersionNo] - The current order_version
/// * [isCurrent] - True when this row is the current version
/// * [projection]
/// * [clinical] - Medication, dose-instruction and safety-review references; present only for the clinical projection
@BuiltValue()
abstract class ClinicalDetailMedicationOrderDto
    implements
        Built<
          ClinicalDetailMedicationOrderDto,
          ClinicalDetailMedicationOrderDtoBuilder
        > {
  @BuiltValueField(wireName: r'schema_version')
  ClinicalDetailMedicationOrderDtoSchemaVersionEnum get schemaVersion;
  // enum schemaVersionEnum {  1,  };

  /// This order version row
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Identity shared by every version
  @BuiltValueField(wireName: r'order_group_id')
  String get orderGroupId;

  /// The exact learner
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Version number of this row
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// The authorized prescriber
  @BuiltValueField(wireName: r'prescriber_id')
  String get prescriberId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// The current (newest) version row of this order group. An administration binds to this id and current_version_no; any other version is refused as stale (US-07.4).
  @BuiltValueField(wireName: r'current_order_id')
  String get currentOrderId;

  /// The current order_version
  @BuiltValueField(wireName: r'current_version_no')
  num get currentVersionNo;

  /// True when this row is the current version
  @BuiltValueField(wireName: r'is_current')
  bool get isCurrent;

  @BuiltValueField(wireName: r'projection')
  ClinicalDetailMedicationOrderDtoProjectionEnum get projection;
  // enum projectionEnum {  clinical,  general,  };

  /// Medication, dose-instruction and safety-review references; present only for the clinical projection
  @BuiltValueField(wireName: r'clinical')
  ClinicalMedicationOrderContentDto? get clinical;

  ClinicalDetailMedicationOrderDto._();

  factory ClinicalDetailMedicationOrderDto([
    void updates(ClinicalDetailMedicationOrderDtoBuilder b),
  ]) = _$ClinicalDetailMedicationOrderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalDetailMedicationOrderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalDetailMedicationOrderDto> get serializer =>
      _$ClinicalDetailMedicationOrderDtoSerializer();
}

class _$ClinicalDetailMedicationOrderDtoSerializer
    implements PrimitiveSerializer<ClinicalDetailMedicationOrderDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalDetailMedicationOrderDto,
    _$ClinicalDetailMedicationOrderDto,
  ];

  @override
  final String wireName = r'ClinicalDetailMedicationOrderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalDetailMedicationOrderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(
        ClinicalDetailMedicationOrderDtoSchemaVersionEnum,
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
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'prescriber_id';
    yield serializers.serialize(
      object.prescriberId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'current_order_id';
    yield serializers.serialize(
      object.currentOrderId,
      specifiedType: const FullType(String),
    );
    yield r'current_version_no';
    yield serializers.serialize(
      object.currentVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'is_current';
    yield serializers.serialize(
      object.isCurrent,
      specifiedType: const FullType(bool),
    );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(
        ClinicalDetailMedicationOrderDtoProjectionEnum,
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
    ClinicalDetailMedicationOrderDto object, {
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
    required ClinicalDetailMedicationOrderDtoBuilder result,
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
                      ClinicalDetailMedicationOrderDtoSchemaVersionEnum,
                    ),
                  )
                  as ClinicalDetailMedicationOrderDtoSchemaVersionEnum;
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'prescriber_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prescriberId = valueDes;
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
        case r'current_order_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentOrderId = valueDes;
          break;
        case r'current_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersionNo = valueDes;
          break;
        case r'is_current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCurrent = valueDes;
          break;
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalDetailMedicationOrderDtoProjectionEnum,
                    ),
                  )
                  as ClinicalDetailMedicationOrderDtoProjectionEnum;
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
  ClinicalDetailMedicationOrderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalDetailMedicationOrderDtoBuilder();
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

class ClinicalDetailMedicationOrderDtoSchemaVersionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'1')
  static const ClinicalDetailMedicationOrderDtoSchemaVersionEnum n1 =
      _$clinicalDetailMedicationOrderDtoSchemaVersionEnum_n1;

  static Serializer<ClinicalDetailMedicationOrderDtoSchemaVersionEnum>
  get serializer =>
      _$clinicalDetailMedicationOrderDtoSchemaVersionEnumSerializer;

  const ClinicalDetailMedicationOrderDtoSchemaVersionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalDetailMedicationOrderDtoSchemaVersionEnum>
  get values => _$clinicalDetailMedicationOrderDtoSchemaVersionEnumValues;
  static ClinicalDetailMedicationOrderDtoSchemaVersionEnum valueOf(
    String name,
  ) => _$clinicalDetailMedicationOrderDtoSchemaVersionEnumValueOf(name);
}

class ClinicalDetailMedicationOrderDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clinical')
  static const ClinicalDetailMedicationOrderDtoProjectionEnum clinical =
      _$clinicalDetailMedicationOrderDtoProjectionEnum_clinical;
  @BuiltValueEnumConst(wireName: r'general')
  static const ClinicalDetailMedicationOrderDtoProjectionEnum general =
      _$clinicalDetailMedicationOrderDtoProjectionEnum_general;

  static Serializer<ClinicalDetailMedicationOrderDtoProjectionEnum>
  get serializer => _$clinicalDetailMedicationOrderDtoProjectionEnumSerializer;

  const ClinicalDetailMedicationOrderDtoProjectionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalDetailMedicationOrderDtoProjectionEnum> get values =>
      _$clinicalDetailMedicationOrderDtoProjectionEnumValues;
  static ClinicalDetailMedicationOrderDtoProjectionEnum valueOf(String name) =>
      _$clinicalDetailMedicationOrderDtoProjectionEnumValueOf(name);
}
