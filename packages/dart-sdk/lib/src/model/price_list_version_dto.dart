//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_version_dto.g.dart';

/// PriceListVersionDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [state]
/// * [effectiveAt]
/// * [payload] - Amounts are decimal text
/// * [draftedBy]
/// * [draftedAt]
/// * [approvedBy]
/// * [approvedAt]
/// * [versionId]
@BuiltValue()
abstract class PriceListVersionDto
    implements Built<PriceListVersionDto, PriceListVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  PriceListVersionDtoKindEnum get kind;
  // enum kindEnum {  price_list,  region_map,  trial_terms,  };

  @BuiltValueField(wireName: r'state')
  PriceListVersionDtoStateEnum get state;
  // enum stateEnum {  draft,  approved,  superseded,  unapproved,  };

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  /// Amounts are decimal text
  @BuiltValueField(wireName: r'payload')
  JsonObject get payload;

  @BuiltValueField(wireName: r'drafted_by')
  String? get draftedBy;

  @BuiltValueField(wireName: r'drafted_at')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'version_id')
  String? get versionId;

  PriceListVersionDto._();

  factory PriceListVersionDto([void updates(PriceListVersionDtoBuilder b)]) =
      _$PriceListVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListVersionDto> get serializer =>
      _$PriceListVersionDtoSerializer();
}

class _$PriceListVersionDtoSerializer
    implements PrimitiveSerializer<PriceListVersionDto> {
  @override
  final Iterable<Type> types = const [
    PriceListVersionDto,
    _$PriceListVersionDto
  ];

  @override
  final String wireName = r'PriceListVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListVersionDto object, {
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
      specifiedType: const FullType(PriceListVersionDtoKindEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PriceListVersionDtoStateEnum),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(JsonObject),
    );
    yield r'drafted_by';
    yield object.draftedBy == null
        ? null
        : serializers.serialize(
            object.draftedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'drafted_at';
    yield serializers.serialize(
      object.draftedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'version_id';
    yield object.versionId == null
        ? null
        : serializers.serialize(
            object.versionId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListVersionDto object, {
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
    required PriceListVersionDtoBuilder result,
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
            specifiedType: const FullType(PriceListVersionDtoKindEnum),
          ) as PriceListVersionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListVersionDtoStateEnum),
          ) as PriceListVersionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'payload':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.payload = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.draftedBy = valueDes;
          break;
        case r'drafted_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.draftedAt = valueDes;
          break;
        case r'approved_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.versionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PriceListVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListVersionDtoBuilder();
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

class PriceListVersionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'price_list')
  static const PriceListVersionDtoKindEnum priceList =
      _$priceListVersionDtoKindEnum_priceList;
  @BuiltValueEnumConst(wireName: r'region_map')
  static const PriceListVersionDtoKindEnum regionMap =
      _$priceListVersionDtoKindEnum_regionMap;
  @BuiltValueEnumConst(wireName: r'trial_terms')
  static const PriceListVersionDtoKindEnum trialTerms =
      _$priceListVersionDtoKindEnum_trialTerms;

  static Serializer<PriceListVersionDtoKindEnum> get serializer =>
      _$priceListVersionDtoKindEnumSerializer;

  const PriceListVersionDtoKindEnum._(String name) : super(name);

  static BuiltSet<PriceListVersionDtoKindEnum> get values =>
      _$priceListVersionDtoKindEnumValues;
  static PriceListVersionDtoKindEnum valueOf(String name) =>
      _$priceListVersionDtoKindEnumValueOf(name);
}

class PriceListVersionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const PriceListVersionDtoStateEnum draft =
      _$priceListVersionDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'approved')
  static const PriceListVersionDtoStateEnum approved =
      _$priceListVersionDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const PriceListVersionDtoStateEnum superseded =
      _$priceListVersionDtoStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'unapproved')
  static const PriceListVersionDtoStateEnum unapproved =
      _$priceListVersionDtoStateEnum_unapproved;

  static Serializer<PriceListVersionDtoStateEnum> get serializer =>
      _$priceListVersionDtoStateEnumSerializer;

  const PriceListVersionDtoStateEnum._(String name) : super(name);

  static BuiltSet<PriceListVersionDtoStateEnum> get values =>
      _$priceListVersionDtoStateEnumValues;
  static PriceListVersionDtoStateEnum valueOf(String name) =>
      _$priceListVersionDtoStateEnumValueOf(name);
}
