//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_schema_variant_draft_dto.g.dart';

/// LocalePolicySchemaVariantDraftDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [code]
/// * [name]
/// * [version]
/// * [institutionTypes]
/// * [availability]
/// * [supersedesVariantId]
/// * [effectiveFrom]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
@BuiltValue()
abstract class LocalePolicySchemaVariantDraftDto
    implements
        Built<LocalePolicySchemaVariantDraftDto,
            LocalePolicySchemaVariantDraftDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  LocalePolicySchemaVariantDraftDtoKindEnum get kind;
  // enum kindEnum {  curriculum,  calendar,  accreditor,  };

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'institution_types')
  BuiltList<String> get institutionTypes;

  @BuiltValueField(wireName: r'availability')
  LocalePolicySchemaVariantDraftDtoAvailabilityEnum get availability;
  // enum availabilityEnum {  admitted,  unavailable,  };

  @BuiltValueField(wireName: r'supersedes_variant_id')
  String? get supersedesVariantId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LocalePolicySchemaVariantDraftDto._();

  factory LocalePolicySchemaVariantDraftDto(
          [void updates(LocalePolicySchemaVariantDraftDtoBuilder b)]) =
      _$LocalePolicySchemaVariantDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySchemaVariantDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySchemaVariantDraftDto> get serializer =>
      _$LocalePolicySchemaVariantDraftDtoSerializer();
}

class _$LocalePolicySchemaVariantDraftDtoSerializer
    implements PrimitiveSerializer<LocalePolicySchemaVariantDraftDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySchemaVariantDraftDto,
    _$LocalePolicySchemaVariantDraftDto
  ];

  @override
  final String wireName = r'LocalePolicySchemaVariantDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySchemaVariantDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LocalePolicySchemaVariantDraftDtoKindEnum),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'institution_types';
    yield serializers.serialize(
      object.institutionTypes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType:
          const FullType(LocalePolicySchemaVariantDraftDtoAvailabilityEnum),
    );
    yield r'supersedes_variant_id';
    yield object.supersedesVariantId == null
        ? null
        : serializers.serialize(
            object.supersedesVariantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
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
    LocalePolicySchemaVariantDraftDto object, {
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
    required LocalePolicySchemaVariantDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LocalePolicySchemaVariantDraftDtoKindEnum),
          ) as LocalePolicySchemaVariantDraftDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.version = valueDes;
          break;
        case r'institution_types':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.institutionTypes.replace(valueDes);
          break;
        case r'availability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                LocalePolicySchemaVariantDraftDtoAvailabilityEnum),
          ) as LocalePolicySchemaVariantDraftDtoAvailabilityEnum;
          result.availability = valueDes;
          break;
        case r'supersedes_variant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesVariantId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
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
  LocalePolicySchemaVariantDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySchemaVariantDraftDtoBuilder();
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

class LocalePolicySchemaVariantDraftDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'curriculum')
  static const LocalePolicySchemaVariantDraftDtoKindEnum curriculum =
      _$localePolicySchemaVariantDraftDtoKindEnum_curriculum;
  @BuiltValueEnumConst(wireName: r'calendar')
  static const LocalePolicySchemaVariantDraftDtoKindEnum calendar =
      _$localePolicySchemaVariantDraftDtoKindEnum_calendar;
  @BuiltValueEnumConst(wireName: r'accreditor')
  static const LocalePolicySchemaVariantDraftDtoKindEnum accreditor =
      _$localePolicySchemaVariantDraftDtoKindEnum_accreditor;

  static Serializer<LocalePolicySchemaVariantDraftDtoKindEnum> get serializer =>
      _$localePolicySchemaVariantDraftDtoKindEnumSerializer;

  const LocalePolicySchemaVariantDraftDtoKindEnum._(String name) : super(name);

  static BuiltSet<LocalePolicySchemaVariantDraftDtoKindEnum> get values =>
      _$localePolicySchemaVariantDraftDtoKindEnumValues;
  static LocalePolicySchemaVariantDraftDtoKindEnum valueOf(String name) =>
      _$localePolicySchemaVariantDraftDtoKindEnumValueOf(name);
}

class LocalePolicySchemaVariantDraftDtoAvailabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'admitted')
  static const LocalePolicySchemaVariantDraftDtoAvailabilityEnum admitted =
      _$localePolicySchemaVariantDraftDtoAvailabilityEnum_admitted;
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const LocalePolicySchemaVariantDraftDtoAvailabilityEnum unavailable =
      _$localePolicySchemaVariantDraftDtoAvailabilityEnum_unavailable;

  static Serializer<LocalePolicySchemaVariantDraftDtoAvailabilityEnum>
      get serializer =>
          _$localePolicySchemaVariantDraftDtoAvailabilityEnumSerializer;

  const LocalePolicySchemaVariantDraftDtoAvailabilityEnum._(String name)
      : super(name);

  static BuiltSet<LocalePolicySchemaVariantDraftDtoAvailabilityEnum>
      get values => _$localePolicySchemaVariantDraftDtoAvailabilityEnumValues;
  static LocalePolicySchemaVariantDraftDtoAvailabilityEnum valueOf(
          String name) =>
      _$localePolicySchemaVariantDraftDtoAvailabilityEnumValueOf(name);
}
