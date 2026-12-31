//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entry_procedure_draft_dto.g.dart';

/// EntryProcedureDraftDto
///
/// Properties:
/// * [intentId] - Client id of this write
/// * [reason]
/// * [requiredFields]
/// * [retentionClass]
/// * [dayBoundaryMinutes]
@BuiltValue()
abstract class EntryProcedureDraftDto
    implements Built<EntryProcedureDraftDto, EntryProcedureDraftDtoBuilder> {
  /// Client id of this write
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'required_fields')
  BuiltList<EntryProcedureDraftDtoRequiredFieldsEnum> get requiredFields;
  // enum requiredFieldsEnum {  id_document_number,  phone,  email,  };

  @BuiltValueField(wireName: r'retention_class')
  String get retentionClass;

  @BuiltValueField(wireName: r'day_boundary_minutes')
  num get dayBoundaryMinutes;

  EntryProcedureDraftDto._();

  factory EntryProcedureDraftDto(
          [void updates(EntryProcedureDraftDtoBuilder b)]) =
      _$EntryProcedureDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EntryProcedureDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntryProcedureDraftDto> get serializer =>
      _$EntryProcedureDraftDtoSerializer();
}

class _$EntryProcedureDraftDtoSerializer
    implements PrimitiveSerializer<EntryProcedureDraftDto> {
  @override
  final Iterable<Type> types = const [
    EntryProcedureDraftDto,
    _$EntryProcedureDraftDto
  ];

  @override
  final String wireName = r'EntryProcedureDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntryProcedureDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'required_fields';
    yield serializers.serialize(
      object.requiredFields,
      specifiedType: const FullType(
          BuiltList, [FullType(EntryProcedureDraftDtoRequiredFieldsEnum)]),
    );
    yield r'retention_class';
    yield serializers.serialize(
      object.retentionClass,
      specifiedType: const FullType(String),
    );
    yield r'day_boundary_minutes';
    yield serializers.serialize(
      object.dayBoundaryMinutes,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EntryProcedureDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EntryProcedureDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'required_fields':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(EntryProcedureDraftDtoRequiredFieldsEnum)]),
          ) as BuiltList<EntryProcedureDraftDtoRequiredFieldsEnum>;
          result.requiredFields.replace(valueDes);
          break;
        case r'retention_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.retentionClass = valueDes;
          break;
        case r'day_boundary_minutes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.dayBoundaryMinutes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EntryProcedureDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntryProcedureDraftDtoBuilder();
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

class EntryProcedureDraftDtoRequiredFieldsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'id_document_number')
  static const EntryProcedureDraftDtoRequiredFieldsEnum idDocumentNumber =
      _$entryProcedureDraftDtoRequiredFieldsEnum_idDocumentNumber;
  @BuiltValueEnumConst(wireName: r'phone')
  static const EntryProcedureDraftDtoRequiredFieldsEnum phone =
      _$entryProcedureDraftDtoRequiredFieldsEnum_phone;
  @BuiltValueEnumConst(wireName: r'email')
  static const EntryProcedureDraftDtoRequiredFieldsEnum email =
      _$entryProcedureDraftDtoRequiredFieldsEnum_email;

  static Serializer<EntryProcedureDraftDtoRequiredFieldsEnum> get serializer =>
      _$entryProcedureDraftDtoRequiredFieldsEnumSerializer;

  const EntryProcedureDraftDtoRequiredFieldsEnum._(String name) : super(name);

  static BuiltSet<EntryProcedureDraftDtoRequiredFieldsEnum> get values =>
      _$entryProcedureDraftDtoRequiredFieldsEnumValues;
  static EntryProcedureDraftDtoRequiredFieldsEnum valueOf(String name) =>
      _$entryProcedureDraftDtoRequiredFieldsEnumValueOf(name);
}
