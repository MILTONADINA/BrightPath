//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_contribution_instants_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_read_item_dto.g.dart';

/// AlumniContributionReadItemDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [state] - State of the family's own lifecycle
/// * [alumniId]
/// * [relationshipVersionId]
/// * [financeSettlementId] - Exact finance settlement reference; the only money source
/// * [instants]
@BuiltValue()
abstract class AlumniContributionReadItemDto
    implements
        Built<
          AlumniContributionReadItemDto,
          AlumniContributionReadItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  AlumniContributionReadItemDtoFamilyEnum get family;
  // enum familyEnum {  finance,  in_kind,  engagement,  LEGACY_UNVERIFIED,  };

  /// State of the family's own lifecycle
  @BuiltValueField(wireName: r'state')
  AlumniContributionReadItemDtoStateEnum get state;
  // enum stateEnum {  OFFERED,  RECEIVED_SETTLED,  ALLOCATED,  LEGACY_UNVERIFIED,  ACCEPTED,  CUSTODY_CONFIRMED,  CORRECTED,  SCHEDULED,  COMPLETED_EVIDENCED,  };

  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'relationship_version_id')
  String? get relationshipVersionId;

  /// Exact finance settlement reference; the only money source
  @BuiltValueField(wireName: r'finance_settlement_id')
  String? get financeSettlementId;

  @BuiltValueField(wireName: r'instants')
  AlumniContributionInstantsDto get instants;

  AlumniContributionReadItemDto._();

  factory AlumniContributionReadItemDto([
    void updates(AlumniContributionReadItemDtoBuilder b),
  ]) = _$AlumniContributionReadItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionReadItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionReadItemDto> get serializer =>
      _$AlumniContributionReadItemDtoSerializer();
}

class _$AlumniContributionReadItemDtoSerializer
    implements PrimitiveSerializer<AlumniContributionReadItemDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionReadItemDto,
    _$AlumniContributionReadItemDto,
  ];

  @override
  final String wireName = r'AlumniContributionReadItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionReadItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(AlumniContributionReadItemDtoFamilyEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AlumniContributionReadItemDtoStateEnum),
    );
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'relationship_version_id';
    yield object.relationshipVersionId == null
        ? null
        : serializers.serialize(
            object.relationshipVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'finance_settlement_id';
    yield object.financeSettlementId == null
        ? null
        : serializers.serialize(
            object.financeSettlementId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'instants';
    yield serializers.serialize(
      object.instants,
      specifiedType: const FullType(AlumniContributionInstantsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionReadItemDto object, {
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
    required AlumniContributionReadItemDtoBuilder result,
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
        case r'family':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionReadItemDtoFamilyEnum,
                    ),
                  )
                  as AlumniContributionReadItemDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionReadItemDtoStateEnum,
                    ),
                  )
                  as AlumniContributionReadItemDtoStateEnum;
          result.state = valueDes;
          break;
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        case r'relationship_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.relationshipVersionId = valueDes;
          break;
        case r'finance_settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.financeSettlementId = valueDes;
          break;
        case r'instants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionInstantsDto,
                    ),
                  )
                  as AlumniContributionInstantsDto;
          result.instants.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionReadItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionReadItemDtoBuilder();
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

class AlumniContributionReadItemDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'finance')
  static const AlumniContributionReadItemDtoFamilyEnum finance =
      _$alumniContributionReadItemDtoFamilyEnum_finance;
  @BuiltValueEnumConst(wireName: r'in_kind')
  static const AlumniContributionReadItemDtoFamilyEnum inKind =
      _$alumniContributionReadItemDtoFamilyEnum_inKind;
  @BuiltValueEnumConst(wireName: r'engagement')
  static const AlumniContributionReadItemDtoFamilyEnum engagement =
      _$alumniContributionReadItemDtoFamilyEnum_engagement;
  @BuiltValueEnumConst(wireName: r'LEGACY_UNVERIFIED')
  static const AlumniContributionReadItemDtoFamilyEnum LEGACY_UNVERIFIED =
      _$alumniContributionReadItemDtoFamilyEnum_LEGACY_UNVERIFIED;

  static Serializer<AlumniContributionReadItemDtoFamilyEnum> get serializer =>
      _$alumniContributionReadItemDtoFamilyEnumSerializer;

  const AlumniContributionReadItemDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<AlumniContributionReadItemDtoFamilyEnum> get values =>
      _$alumniContributionReadItemDtoFamilyEnumValues;
  static AlumniContributionReadItemDtoFamilyEnum valueOf(String name) =>
      _$alumniContributionReadItemDtoFamilyEnumValueOf(name);
}

class AlumniContributionReadItemDtoStateEnum extends EnumClass {
  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'OFFERED')
  static const AlumniContributionReadItemDtoStateEnum OFFERED =
      _$alumniContributionReadItemDtoStateEnum_OFFERED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'RECEIVED_SETTLED')
  static const AlumniContributionReadItemDtoStateEnum RECEIVED_SETTLED =
      _$alumniContributionReadItemDtoStateEnum_RECEIVED_SETTLED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'ALLOCATED')
  static const AlumniContributionReadItemDtoStateEnum ALLOCATED =
      _$alumniContributionReadItemDtoStateEnum_ALLOCATED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'LEGACY_UNVERIFIED')
  static const AlumniContributionReadItemDtoStateEnum LEGACY_UNVERIFIED =
      _$alumniContributionReadItemDtoStateEnum_LEGACY_UNVERIFIED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AlumniContributionReadItemDtoStateEnum ACCEPTED =
      _$alumniContributionReadItemDtoStateEnum_ACCEPTED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'CUSTODY_CONFIRMED')
  static const AlumniContributionReadItemDtoStateEnum CUSTODY_CONFIRMED =
      _$alumniContributionReadItemDtoStateEnum_CUSTODY_CONFIRMED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const AlumniContributionReadItemDtoStateEnum CORRECTED =
      _$alumniContributionReadItemDtoStateEnum_CORRECTED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const AlumniContributionReadItemDtoStateEnum SCHEDULED =
      _$alumniContributionReadItemDtoStateEnum_SCHEDULED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'COMPLETED_EVIDENCED')
  static const AlumniContributionReadItemDtoStateEnum COMPLETED_EVIDENCED =
      _$alumniContributionReadItemDtoStateEnum_COMPLETED_EVIDENCED;

  static Serializer<AlumniContributionReadItemDtoStateEnum> get serializer =>
      _$alumniContributionReadItemDtoStateEnumSerializer;

  const AlumniContributionReadItemDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniContributionReadItemDtoStateEnum> get values =>
      _$alumniContributionReadItemDtoStateEnumValues;
  static AlumniContributionReadItemDtoStateEnum valueOf(String name) =>
      _$alumniContributionReadItemDtoStateEnumValueOf(name);
}
