//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_schema_variant_publication_dto.g.dart';

/// LocalePolicySchemaVariantPublicationDto
///
/// Properties:
/// * [id]
/// * [variantId]
/// * [draftId]
/// * [kind]
/// * [code]
/// * [supersedesVariantId]
/// * [effectiveFrom]
/// * [decisionRef]
/// * [draftedBy]
/// * [publishedBy]
/// * [createdAt]
@BuiltValue()
abstract class LocalePolicySchemaVariantPublicationDto
    implements
        Built<LocalePolicySchemaVariantPublicationDto,
            LocalePolicySchemaVariantPublicationDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'variant_id')
  String get variantId;

  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  @BuiltValueField(wireName: r'kind')
  LocalePolicySchemaVariantPublicationDtoKindEnum get kind;
  // enum kindEnum {  curriculum,  calendar,  accreditor,  };

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'supersedes_variant_id')
  String? get supersedesVariantId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'decision_ref')
  String get decisionRef;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LocalePolicySchemaVariantPublicationDto._();

  factory LocalePolicySchemaVariantPublicationDto(
          [void updates(LocalePolicySchemaVariantPublicationDtoBuilder b)]) =
      _$LocalePolicySchemaVariantPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySchemaVariantPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySchemaVariantPublicationDto> get serializer =>
      _$LocalePolicySchemaVariantPublicationDtoSerializer();
}

class _$LocalePolicySchemaVariantPublicationDtoSerializer
    implements PrimitiveSerializer<LocalePolicySchemaVariantPublicationDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySchemaVariantPublicationDto,
    _$LocalePolicySchemaVariantPublicationDto
  ];

  @override
  final String wireName = r'LocalePolicySchemaVariantPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySchemaVariantPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'variant_id';
    yield serializers.serialize(
      object.variantId,
      specifiedType: const FullType(String),
    );
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType:
          const FullType(LocalePolicySchemaVariantPublicationDtoKindEnum),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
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
    yield r'decision_ref';
    yield serializers.serialize(
      object.decisionRef,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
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
    LocalePolicySchemaVariantPublicationDto object, {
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
    required LocalePolicySchemaVariantPublicationDtoBuilder result,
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
        case r'variant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.variantId = valueDes;
          break;
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LocalePolicySchemaVariantPublicationDtoKindEnum),
          ) as LocalePolicySchemaVariantPublicationDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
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
        case r'decision_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.decisionRef = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishedBy = valueDes;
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
  LocalePolicySchemaVariantPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySchemaVariantPublicationDtoBuilder();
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

class LocalePolicySchemaVariantPublicationDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'curriculum')
  static const LocalePolicySchemaVariantPublicationDtoKindEnum curriculum =
      _$localePolicySchemaVariantPublicationDtoKindEnum_curriculum;
  @BuiltValueEnumConst(wireName: r'calendar')
  static const LocalePolicySchemaVariantPublicationDtoKindEnum calendar =
      _$localePolicySchemaVariantPublicationDtoKindEnum_calendar;
  @BuiltValueEnumConst(wireName: r'accreditor')
  static const LocalePolicySchemaVariantPublicationDtoKindEnum accreditor =
      _$localePolicySchemaVariantPublicationDtoKindEnum_accreditor;

  static Serializer<LocalePolicySchemaVariantPublicationDtoKindEnum>
      get serializer =>
          _$localePolicySchemaVariantPublicationDtoKindEnumSerializer;

  const LocalePolicySchemaVariantPublicationDtoKindEnum._(String name)
      : super(name);

  static BuiltSet<LocalePolicySchemaVariantPublicationDtoKindEnum> get values =>
      _$localePolicySchemaVariantPublicationDtoKindEnumValues;
  static LocalePolicySchemaVariantPublicationDtoKindEnum valueOf(String name) =>
      _$localePolicySchemaVariantPublicationDtoKindEnumValueOf(name);
}
