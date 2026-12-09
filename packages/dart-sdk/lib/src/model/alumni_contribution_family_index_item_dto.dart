//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_contribution_instants_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_family_index_item_dto.g.dart';

/// AlumniContributionFamilyIndexItemDto
///
/// Properties:
/// * [id]
/// * [family] - finance, in_kind or engagement
/// * [state]
/// * [relationshipVersionId]
/// * [financeSettlementId]
/// * [instants]
@BuiltValue()
abstract class AlumniContributionFamilyIndexItemDto
    implements
        Built<
          AlumniContributionFamilyIndexItemDto,
          AlumniContributionFamilyIndexItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// finance, in_kind or engagement
  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'relationship_version_id')
  String? get relationshipVersionId;

  @BuiltValueField(wireName: r'finance_settlement_id')
  String? get financeSettlementId;

  @BuiltValueField(wireName: r'instants')
  AlumniContributionInstantsDto get instants;

  AlumniContributionFamilyIndexItemDto._();

  factory AlumniContributionFamilyIndexItemDto([
    void updates(AlumniContributionFamilyIndexItemDtoBuilder b),
  ]) = _$AlumniContributionFamilyIndexItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionFamilyIndexItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionFamilyIndexItemDto> get serializer =>
      _$AlumniContributionFamilyIndexItemDtoSerializer();
}

class _$AlumniContributionFamilyIndexItemDtoSerializer
    implements PrimitiveSerializer<AlumniContributionFamilyIndexItemDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionFamilyIndexItemDto,
    _$AlumniContributionFamilyIndexItemDto,
  ];

  @override
  final String wireName = r'AlumniContributionFamilyIndexItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionFamilyIndexItemDto object, {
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
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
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
    AlumniContributionFamilyIndexItemDto object, {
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
    required AlumniContributionFamilyIndexItemDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.family = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
  AlumniContributionFamilyIndexItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionFamilyIndexItemDtoBuilder();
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
