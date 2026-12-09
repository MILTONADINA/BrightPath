//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_condition_record_dto.g.dart';

/// AssetEvidenceConditionRecordDto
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
/// * [replayed] - True when an earlier identical intent answered
@BuiltValue()
abstract class AssetEvidenceConditionRecordDto
    implements
        Built<
          AssetEvidenceConditionRecordDto,
          AssetEvidenceConditionRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'base_version')
  num? get baseVersion;

  @BuiltValueField(wireName: r'event_type')
  AssetEvidenceConditionRecordDtoEventTypeEnum get eventType;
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

  /// True when an earlier identical intent answered
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetEvidenceConditionRecordDto._();

  factory AssetEvidenceConditionRecordDto([
    void updates(AssetEvidenceConditionRecordDtoBuilder b),
  ]) = _$AssetEvidenceConditionRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceConditionRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceConditionRecordDto> get serializer =>
      _$AssetEvidenceConditionRecordDtoSerializer();
}

class _$AssetEvidenceConditionRecordDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceConditionRecordDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceConditionRecordDto,
    _$AssetEvidenceConditionRecordDto,
  ];

  @override
  final String wireName = r'AssetEvidenceConditionRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceConditionRecordDto object, {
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
      specifiedType: const FullType(
        AssetEvidenceConditionRecordDtoEventTypeEnum,
      ),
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
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetEvidenceConditionRecordDto object, {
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
    required AssetEvidenceConditionRecordDtoBuilder result,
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
                      AssetEvidenceConditionRecordDtoEventTypeEnum,
                    ),
                  )
                  as AssetEvidenceConditionRecordDtoEventTypeEnum;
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
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetEvidenceConditionRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceConditionRecordDtoBuilder();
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

class AssetEvidenceConditionRecordDtoEventTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPENING')
  static const AssetEvidenceConditionRecordDtoEventTypeEnum OPENING =
      _$assetEvidenceConditionRecordDtoEventTypeEnum_OPENING;
  @BuiltValueEnumConst(wireName: r'CHANGED')
  static const AssetEvidenceConditionRecordDtoEventTypeEnum CHANGED =
      _$assetEvidenceConditionRecordDtoEventTypeEnum_CHANGED;

  static Serializer<AssetEvidenceConditionRecordDtoEventTypeEnum>
  get serializer => _$assetEvidenceConditionRecordDtoEventTypeEnumSerializer;

  const AssetEvidenceConditionRecordDtoEventTypeEnum._(String name)
    : super(name);

  static BuiltSet<AssetEvidenceConditionRecordDtoEventTypeEnum> get values =>
      _$assetEvidenceConditionRecordDtoEventTypeEnumValues;
  static AssetEvidenceConditionRecordDtoEventTypeEnum valueOf(String name) =>
      _$assetEvidenceConditionRecordDtoEventTypeEnumValueOf(name);
}
