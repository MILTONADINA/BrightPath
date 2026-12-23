//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_draft_schema_variant_dto.g.dart';

/// LocalePolicyDraftSchemaVariantDto
///
/// Properties:
/// * [intentId]
/// * [kind]
/// * [code]
/// * [name]
/// * [version]
/// * [institutionTypes]
/// * [availability] - unavailable withdraws the line from selection
/// * [supersedesVariantId] - The published version of the same kind and code it replaces
/// * [effectiveFrom]
/// * [reason]
@BuiltValue()
abstract class LocalePolicyDraftSchemaVariantDto
    implements
        Built<LocalePolicyDraftSchemaVariantDto,
            LocalePolicyDraftSchemaVariantDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  LocalePolicyDraftSchemaVariantDtoKindEnum get kind;
  // enum kindEnum {  curriculum,  calendar,  accreditor,  };

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'institution_types')
  BuiltList<String> get institutionTypes;

  /// unavailable withdraws the line from selection
  @BuiltValueField(wireName: r'availability')
  LocalePolicyDraftSchemaVariantDtoAvailabilityEnum get availability;
  // enum availabilityEnum {  admitted,  unavailable,  };

  /// The published version of the same kind and code it replaces
  @BuiltValueField(wireName: r'supersedes_variant_id')
  String? get supersedesVariantId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LocalePolicyDraftSchemaVariantDto._();

  factory LocalePolicyDraftSchemaVariantDto(
          [void updates(LocalePolicyDraftSchemaVariantDtoBuilder b)]) =
      _$LocalePolicyDraftSchemaVariantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyDraftSchemaVariantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyDraftSchemaVariantDto> get serializer =>
      _$LocalePolicyDraftSchemaVariantDtoSerializer();
}

class _$LocalePolicyDraftSchemaVariantDtoSerializer
    implements PrimitiveSerializer<LocalePolicyDraftSchemaVariantDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyDraftSchemaVariantDto,
    _$LocalePolicyDraftSchemaVariantDto
  ];

  @override
  final String wireName = r'LocalePolicyDraftSchemaVariantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyDraftSchemaVariantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LocalePolicyDraftSchemaVariantDtoKindEnum),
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
          const FullType(LocalePolicyDraftSchemaVariantDtoAvailabilityEnum),
    );
    if (object.supersedesVariantId != null) {
      yield r'supersedes_variant_id';
      yield serializers.serialize(
        object.supersedesVariantId,
        specifiedType: const FullType(String),
      );
    }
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyDraftSchemaVariantDto object, {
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
    required LocalePolicyDraftSchemaVariantDtoBuilder result,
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
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LocalePolicyDraftSchemaVariantDtoKindEnum),
          ) as LocalePolicyDraftSchemaVariantDtoKindEnum;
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
                LocalePolicyDraftSchemaVariantDtoAvailabilityEnum),
          ) as LocalePolicyDraftSchemaVariantDtoAvailabilityEnum;
          result.availability = valueDes;
          break;
        case r'supersedes_variant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyDraftSchemaVariantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyDraftSchemaVariantDtoBuilder();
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

class LocalePolicyDraftSchemaVariantDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'curriculum')
  static const LocalePolicyDraftSchemaVariantDtoKindEnum curriculum =
      _$localePolicyDraftSchemaVariantDtoKindEnum_curriculum;
  @BuiltValueEnumConst(wireName: r'calendar')
  static const LocalePolicyDraftSchemaVariantDtoKindEnum calendar =
      _$localePolicyDraftSchemaVariantDtoKindEnum_calendar;
  @BuiltValueEnumConst(wireName: r'accreditor')
  static const LocalePolicyDraftSchemaVariantDtoKindEnum accreditor =
      _$localePolicyDraftSchemaVariantDtoKindEnum_accreditor;

  static Serializer<LocalePolicyDraftSchemaVariantDtoKindEnum> get serializer =>
      _$localePolicyDraftSchemaVariantDtoKindEnumSerializer;

  const LocalePolicyDraftSchemaVariantDtoKindEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyDraftSchemaVariantDtoKindEnum> get values =>
      _$localePolicyDraftSchemaVariantDtoKindEnumValues;
  static LocalePolicyDraftSchemaVariantDtoKindEnum valueOf(String name) =>
      _$localePolicyDraftSchemaVariantDtoKindEnumValueOf(name);
}

class LocalePolicyDraftSchemaVariantDtoAvailabilityEnum extends EnumClass {
  /// unavailable withdraws the line from selection
  @BuiltValueEnumConst(wireName: r'admitted')
  static const LocalePolicyDraftSchemaVariantDtoAvailabilityEnum admitted =
      _$localePolicyDraftSchemaVariantDtoAvailabilityEnum_admitted;

  /// unavailable withdraws the line from selection
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const LocalePolicyDraftSchemaVariantDtoAvailabilityEnum unavailable =
      _$localePolicyDraftSchemaVariantDtoAvailabilityEnum_unavailable;

  static Serializer<LocalePolicyDraftSchemaVariantDtoAvailabilityEnum>
      get serializer =>
          _$localePolicyDraftSchemaVariantDtoAvailabilityEnumSerializer;

  const LocalePolicyDraftSchemaVariantDtoAvailabilityEnum._(String name)
      : super(name);

  static BuiltSet<LocalePolicyDraftSchemaVariantDtoAvailabilityEnum>
      get values => _$localePolicyDraftSchemaVariantDtoAvailabilityEnumValues;
  static LocalePolicyDraftSchemaVariantDtoAvailabilityEnum valueOf(
          String name) =>
      _$localePolicyDraftSchemaVariantDtoAvailabilityEnumValueOf(name);
}
