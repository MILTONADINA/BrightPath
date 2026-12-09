//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_condition_dto.g.dart';

/// AssetEvidenceConditionDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [baseVersion]
/// * [eventType]
/// * [condition]
/// * [location]
/// * [reason]
/// * [organizationId]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class AssetEvidenceConditionDto
    implements
        Built<AssetEvidenceConditionDto, AssetEvidenceConditionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'base_version')
  num? get baseVersion;

  @BuiltValueField(wireName: r'event_type')
  AssetEvidenceConditionDtoEventTypeEnum get eventType;
  // enum eventTypeEnum {  OPENING,  CHANGED,  };

  @BuiltValueField(wireName: r'condition')
  String? get condition;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'created_by')
  String? get createdBy;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  AssetEvidenceConditionDto._();

  factory AssetEvidenceConditionDto([
    void updates(AssetEvidenceConditionDtoBuilder b),
  ]) = _$AssetEvidenceConditionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceConditionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceConditionDto> get serializer =>
      _$AssetEvidenceConditionDtoSerializer();
}

class _$AssetEvidenceConditionDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceConditionDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceConditionDto,
    _$AssetEvidenceConditionDto,
  ];

  @override
  final String wireName = r'AssetEvidenceConditionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceConditionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'base_version';
    yield object.baseVersion == null
        ? null
        : serializers.serialize(
            object.baseVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(AssetEvidenceConditionDtoEventTypeEnum),
    );
    yield r'condition';
    yield object.condition == null
        ? null
        : serializers.serialize(
            object.condition,
            specifiedType: const FullType.nullable(String),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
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
    AssetEvidenceConditionDto object, {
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
    required AssetEvidenceConditionDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'event_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetEvidenceConditionDtoEventTypeEnum,
                    ),
                  )
                  as AssetEvidenceConditionDtoEventTypeEnum;
          result.eventType = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.condition = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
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
  AssetEvidenceConditionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceConditionDtoBuilder();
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

class AssetEvidenceConditionDtoEventTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPENING')
  static const AssetEvidenceConditionDtoEventTypeEnum OPENING =
      _$assetEvidenceConditionDtoEventTypeEnum_OPENING;
  @BuiltValueEnumConst(wireName: r'CHANGED')
  static const AssetEvidenceConditionDtoEventTypeEnum CHANGED =
      _$assetEvidenceConditionDtoEventTypeEnum_CHANGED;

  static Serializer<AssetEvidenceConditionDtoEventTypeEnum> get serializer =>
      _$assetEvidenceConditionDtoEventTypeEnumSerializer;

  const AssetEvidenceConditionDtoEventTypeEnum._(String name) : super(name);

  static BuiltSet<AssetEvidenceConditionDtoEventTypeEnum> get values =>
      _$assetEvidenceConditionDtoEventTypeEnumValues;
  static AssetEvidenceConditionDtoEventTypeEnum valueOf(String name) =>
      _$assetEvidenceConditionDtoEventTypeEnumValueOf(name);
}
