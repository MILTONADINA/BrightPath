//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_withdrawal_view_dto.g.dart';

/// AdmissionsWithdrawalViewDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [authorityBasis]
/// * [offerId] - Offer withdrawn with the application, when one was current
/// * [capacityOutcome] - Capacity outcome: a held reservation is released once
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsWithdrawalViewDto
    implements
        Built<AdmissionsWithdrawalViewDto, AdmissionsWithdrawalViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'authority_basis')
  AdmissionsWithdrawalViewDtoAuthorityBasisEnum get authorityBasis;
  // enum authorityBasisEnum {  APPLICANT,  REPRESENTATIVE,  };

  /// Offer withdrawn with the application, when one was current
  @BuiltValueField(wireName: r'offer_id')
  String? get offerId;

  /// Capacity outcome: a held reservation is released once
  @BuiltValueField(wireName: r'capacity_outcome')
  AdmissionsWithdrawalViewDtoCapacityOutcomeEnum get capacityOutcome;
  // enum capacityOutcomeEnum {  RELEASED,  NONE,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsWithdrawalViewDto._();

  factory AdmissionsWithdrawalViewDto([
    void updates(AdmissionsWithdrawalViewDtoBuilder b),
  ]) = _$AdmissionsWithdrawalViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsWithdrawalViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsWithdrawalViewDto> get serializer =>
      _$AdmissionsWithdrawalViewDtoSerializer();
}

class _$AdmissionsWithdrawalViewDtoSerializer
    implements PrimitiveSerializer<AdmissionsWithdrawalViewDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsWithdrawalViewDto,
    _$AdmissionsWithdrawalViewDto,
  ];

  @override
  final String wireName = r'AdmissionsWithdrawalViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsWithdrawalViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'authority_basis';
    yield serializers.serialize(
      object.authorityBasis,
      specifiedType: const FullType(
        AdmissionsWithdrawalViewDtoAuthorityBasisEnum,
      ),
    );
    yield r'offer_id';
    yield object.offerId == null
        ? null
        : serializers.serialize(
            object.offerId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capacity_outcome';
    yield serializers.serialize(
      object.capacityOutcome,
      specifiedType: const FullType(
        AdmissionsWithdrawalViewDtoCapacityOutcomeEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    AdmissionsWithdrawalViewDto object, {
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
    required AdmissionsWithdrawalViewDtoBuilder result,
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
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'authority_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsWithdrawalViewDtoAuthorityBasisEnum,
                    ),
                  )
                  as AdmissionsWithdrawalViewDtoAuthorityBasisEnum;
          result.authorityBasis = valueDes;
          break;
        case r'offer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.offerId = valueDes;
          break;
        case r'capacity_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsWithdrawalViewDtoCapacityOutcomeEnum,
                    ),
                  )
                  as AdmissionsWithdrawalViewDtoCapacityOutcomeEnum;
          result.capacityOutcome = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
  AdmissionsWithdrawalViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsWithdrawalViewDtoBuilder();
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

class AdmissionsWithdrawalViewDtoAuthorityBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPLICANT')
  static const AdmissionsWithdrawalViewDtoAuthorityBasisEnum APPLICANT =
      _$admissionsWithdrawalViewDtoAuthorityBasisEnum_APPLICANT;
  @BuiltValueEnumConst(wireName: r'REPRESENTATIVE')
  static const AdmissionsWithdrawalViewDtoAuthorityBasisEnum REPRESENTATIVE =
      _$admissionsWithdrawalViewDtoAuthorityBasisEnum_REPRESENTATIVE;

  static Serializer<AdmissionsWithdrawalViewDtoAuthorityBasisEnum>
  get serializer => _$admissionsWithdrawalViewDtoAuthorityBasisEnumSerializer;

  const AdmissionsWithdrawalViewDtoAuthorityBasisEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsWithdrawalViewDtoAuthorityBasisEnum> get values =>
      _$admissionsWithdrawalViewDtoAuthorityBasisEnumValues;
  static AdmissionsWithdrawalViewDtoAuthorityBasisEnum valueOf(String name) =>
      _$admissionsWithdrawalViewDtoAuthorityBasisEnumValueOf(name);
}

class AdmissionsWithdrawalViewDtoCapacityOutcomeEnum extends EnumClass {
  /// Capacity outcome: a held reservation is released once
  @BuiltValueEnumConst(wireName: r'RELEASED')
  static const AdmissionsWithdrawalViewDtoCapacityOutcomeEnum RELEASED =
      _$admissionsWithdrawalViewDtoCapacityOutcomeEnum_RELEASED;

  /// Capacity outcome: a held reservation is released once
  @BuiltValueEnumConst(wireName: r'NONE')
  static const AdmissionsWithdrawalViewDtoCapacityOutcomeEnum NONE =
      _$admissionsWithdrawalViewDtoCapacityOutcomeEnum_NONE;

  static Serializer<AdmissionsWithdrawalViewDtoCapacityOutcomeEnum>
  get serializer => _$admissionsWithdrawalViewDtoCapacityOutcomeEnumSerializer;

  const AdmissionsWithdrawalViewDtoCapacityOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsWithdrawalViewDtoCapacityOutcomeEnum> get values =>
      _$admissionsWithdrawalViewDtoCapacityOutcomeEnumValues;
  static AdmissionsWithdrawalViewDtoCapacityOutcomeEnum valueOf(String name) =>
      _$admissionsWithdrawalViewDtoCapacityOutcomeEnumValueOf(name);
}
