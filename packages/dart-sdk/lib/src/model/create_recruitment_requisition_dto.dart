//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_recruitment_requisition_dto.g.dart';

/// CreateRecruitmentRequisitionDto
///
/// Properties:
/// * [purpose]
/// * [essentialCriteria]
/// * [location]
/// * [termsRef]
/// * [compensationMin]
/// * [compensationMax]
/// * [currency] - ISO 4217 code
/// * [reviewerIds]
/// * [conflictDeclarations] - Staff user ids declared conflicted with this requisition.
/// * [outreachChannels]
/// * [intentId] - Client intent id; a replay returns the same requisition.
/// * [organizationId] - Leaf school of the requisition.
@BuiltValue()
abstract class CreateRecruitmentRequisitionDto
    implements
        Built<
          CreateRecruitmentRequisitionDto,
          CreateRecruitmentRequisitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'essential_criteria')
  BuiltList<String>? get essentialCriteria;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'terms_ref')
  String? get termsRef;

  @BuiltValueField(wireName: r'compensation_min')
  String? get compensationMin;

  @BuiltValueField(wireName: r'compensation_max')
  String? get compensationMax;

  /// ISO 4217 code
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'reviewer_ids')
  BuiltList<String>? get reviewerIds;

  /// Staff user ids declared conflicted with this requisition.
  @BuiltValueField(wireName: r'conflict_declarations')
  BuiltList<String>? get conflictDeclarations;

  @BuiltValueField(wireName: r'outreach_channels')
  BuiltList<String>? get outreachChannels;

  /// Client intent id; a replay returns the same requisition.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school of the requisition.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  CreateRecruitmentRequisitionDto._();

  factory CreateRecruitmentRequisitionDto([
    void updates(CreateRecruitmentRequisitionDtoBuilder b),
  ]) = _$CreateRecruitmentRequisitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRecruitmentRequisitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRecruitmentRequisitionDto> get serializer =>
      _$CreateRecruitmentRequisitionDtoSerializer();
}

class _$CreateRecruitmentRequisitionDtoSerializer
    implements PrimitiveSerializer<CreateRecruitmentRequisitionDto> {
  @override
  final Iterable<Type> types = const [
    CreateRecruitmentRequisitionDto,
    _$CreateRecruitmentRequisitionDto,
  ];

  @override
  final String wireName = r'CreateRecruitmentRequisitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRecruitmentRequisitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
    if (object.essentialCriteria != null) {
      yield r'essential_criteria';
      yield serializers.serialize(
        object.essentialCriteria,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.termsRef != null) {
      yield r'terms_ref';
      yield serializers.serialize(
        object.termsRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.compensationMin != null) {
      yield r'compensation_min';
      yield serializers.serialize(
        object.compensationMin,
        specifiedType: const FullType(String),
      );
    }
    if (object.compensationMax != null) {
      yield r'compensation_max';
      yield serializers.serialize(
        object.compensationMax,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.reviewerIds != null) {
      yield r'reviewer_ids';
      yield serializers.serialize(
        object.reviewerIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.conflictDeclarations != null) {
      yield r'conflict_declarations';
      yield serializers.serialize(
        object.conflictDeclarations,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.outreachChannels != null) {
      yield r'outreach_channels';
      yield serializers.serialize(
        object.outreachChannels,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRecruitmentRequisitionDto object, {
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
    required CreateRecruitmentRequisitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'essential_criteria':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.essentialCriteria.replace(valueDes);
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsRef = valueDes;
          break;
        case r'compensation_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.compensationMin = valueDes;
          break;
        case r'compensation_max':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.compensationMax = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'reviewer_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reviewerIds.replace(valueDes);
          break;
        case r'conflict_declarations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.conflictDeclarations.replace(valueDes);
          break;
        case r'outreach_channels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.outreachChannels.replace(valueDes);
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRecruitmentRequisitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRecruitmentRequisitionDtoBuilder();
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
