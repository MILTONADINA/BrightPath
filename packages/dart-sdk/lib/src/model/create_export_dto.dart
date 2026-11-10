//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_export_dto.g.dart';

/// CreateExportDto
///
/// Properties:
/// * [organizationId] - ADR-006 leaf school scope
/// * [purpose]
/// * [intentId] - Client intent key; a replay with the same intent returns the same job
/// * [filters] - Canonical filter set bound to the job
@BuiltValue()
abstract class CreateExportDto
    implements Built<CreateExportDto, CreateExportDtoBuilder> {
  /// ADR-006 leaf school scope
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'purpose')
  CreateExportDtoPurposeEnum get purpose;
  // enum purposeEnum {  DATA_SUBJECT_PORTABILITY,  ADMINISTRATIVE_REPORT,  REGULATOR_HANDOVER,  SUPPORT_EVIDENCE,  };

  /// Client intent key; a replay with the same intent returns the same job
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Canonical filter set bound to the job
  @BuiltValueField(wireName: r'filters')
  JsonObject? get filters;

  CreateExportDto._();

  factory CreateExportDto([void updates(CreateExportDtoBuilder b)]) =
      _$CreateExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExportDto> get serializer =>
      _$CreateExportDtoSerializer();
}

class _$CreateExportDtoSerializer
    implements PrimitiveSerializer<CreateExportDto> {
  @override
  final Iterable<Type> types = const [CreateExportDto, _$CreateExportDto];

  @override
  final String wireName = r'CreateExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CreateExportDtoPurposeEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.filters != null) {
      yield r'filters';
      yield serializers.serialize(
        object.filters,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExportDto object, {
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
    required CreateExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateExportDtoPurposeEnum),
          ) as CreateExportDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'filters':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.filters = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExportDtoBuilder();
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

class CreateExportDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATA_SUBJECT_PORTABILITY')
  static const CreateExportDtoPurposeEnum DATA_SUBJECT_PORTABILITY =
      _$createExportDtoPurposeEnum_DATA_SUBJECT_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'ADMINISTRATIVE_REPORT')
  static const CreateExportDtoPurposeEnum ADMINISTRATIVE_REPORT =
      _$createExportDtoPurposeEnum_ADMINISTRATIVE_REPORT;
  @BuiltValueEnumConst(wireName: r'REGULATOR_HANDOVER')
  static const CreateExportDtoPurposeEnum REGULATOR_HANDOVER =
      _$createExportDtoPurposeEnum_REGULATOR_HANDOVER;
  @BuiltValueEnumConst(wireName: r'SUPPORT_EVIDENCE')
  static const CreateExportDtoPurposeEnum SUPPORT_EVIDENCE =
      _$createExportDtoPurposeEnum_SUPPORT_EVIDENCE;

  static Serializer<CreateExportDtoPurposeEnum> get serializer =>
      _$createExportDtoPurposeEnumSerializer;

  const CreateExportDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CreateExportDtoPurposeEnum> get values =>
      _$createExportDtoPurposeEnumValues;
  static CreateExportDtoPurposeEnum valueOf(String name) =>
      _$createExportDtoPurposeEnumValueOf(name);
}
