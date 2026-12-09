//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_check_view_dto.g.dart';

/// RecruitmentCheckViewDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [kind]
/// * [basis]
/// * [sourceRef]
/// * [verifiedSource]
/// * [relevanceNote]
/// * [disputeState]
/// * [audience]
/// * [usableForDecision]
/// * [recordedAt]
@BuiltValue()
abstract class RecruitmentCheckViewDto
    implements Built<RecruitmentCheckViewDto, RecruitmentCheckViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'kind')
  RecruitmentCheckViewDtoKindEnum get kind;
  // enum kindEnum {  reference,  background,  safeguarding,  };

  @BuiltValueField(wireName: r'basis')
  RecruitmentCheckViewDtoBasisEnum get basis;
  // enum basisEnum {  consent,  legal_basis,  };

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'verified_source')
  bool get verifiedSource;

  @BuiltValueField(wireName: r'relevance_note')
  String get relevanceNote;

  @BuiltValueField(wireName: r'dispute_state')
  RecruitmentCheckViewDtoDisputeStateEnum get disputeState;
  // enum disputeStateEnum {  none,  open,  upheld,  resolved_allowed,  };

  @BuiltValueField(wireName: r'audience')
  RecruitmentCheckViewDtoAudienceEnum get audience;
  // enum audienceEnum {  restricted,  };

  @BuiltValueField(wireName: r'usable_for_decision')
  bool get usableForDecision;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  RecruitmentCheckViewDto._();

  factory RecruitmentCheckViewDto([
    void updates(RecruitmentCheckViewDtoBuilder b),
  ]) = _$RecruitmentCheckViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentCheckViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentCheckViewDto> get serializer =>
      _$RecruitmentCheckViewDtoSerializer();
}

class _$RecruitmentCheckViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentCheckViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentCheckViewDto,
    _$RecruitmentCheckViewDto,
  ];

  @override
  final String wireName = r'RecruitmentCheckViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentCheckViewDto object, {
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
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecruitmentCheckViewDtoKindEnum),
    );
    yield r'basis';
    yield serializers.serialize(
      object.basis,
      specifiedType: const FullType(RecruitmentCheckViewDtoBasisEnum),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'verified_source';
    yield serializers.serialize(
      object.verifiedSource,
      specifiedType: const FullType(bool),
    );
    yield r'relevance_note';
    yield serializers.serialize(
      object.relevanceNote,
      specifiedType: const FullType(String),
    );
    yield r'dispute_state';
    yield serializers.serialize(
      object.disputeState,
      specifiedType: const FullType(RecruitmentCheckViewDtoDisputeStateEnum),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(RecruitmentCheckViewDtoAudienceEnum),
    );
    yield r'usable_for_decision';
    yield serializers.serialize(
      object.usableForDecision,
      specifiedType: const FullType(bool),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentCheckViewDto object, {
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
    required RecruitmentCheckViewDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentCheckViewDtoKindEnum,
                    ),
                  )
                  as RecruitmentCheckViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentCheckViewDtoBasisEnum,
                    ),
                  )
                  as RecruitmentCheckViewDtoBasisEnum;
          result.basis = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        case r'verified_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verifiedSource = valueDes;
          break;
        case r'relevance_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relevanceNote = valueDes;
          break;
        case r'dispute_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentCheckViewDtoDisputeStateEnum,
                    ),
                  )
                  as RecruitmentCheckViewDtoDisputeStateEnum;
          result.disputeState = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentCheckViewDtoAudienceEnum,
                    ),
                  )
                  as RecruitmentCheckViewDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'usable_for_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.usableForDecision = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentCheckViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentCheckViewDtoBuilder();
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

class RecruitmentCheckViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reference')
  static const RecruitmentCheckViewDtoKindEnum reference =
      _$recruitmentCheckViewDtoKindEnum_reference;
  @BuiltValueEnumConst(wireName: r'background')
  static const RecruitmentCheckViewDtoKindEnum background =
      _$recruitmentCheckViewDtoKindEnum_background;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const RecruitmentCheckViewDtoKindEnum safeguarding =
      _$recruitmentCheckViewDtoKindEnum_safeguarding;

  static Serializer<RecruitmentCheckViewDtoKindEnum> get serializer =>
      _$recruitmentCheckViewDtoKindEnumSerializer;

  const RecruitmentCheckViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecruitmentCheckViewDtoKindEnum> get values =>
      _$recruitmentCheckViewDtoKindEnumValues;
  static RecruitmentCheckViewDtoKindEnum valueOf(String name) =>
      _$recruitmentCheckViewDtoKindEnumValueOf(name);
}

class RecruitmentCheckViewDtoBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'consent')
  static const RecruitmentCheckViewDtoBasisEnum consent =
      _$recruitmentCheckViewDtoBasisEnum_consent;
  @BuiltValueEnumConst(wireName: r'legal_basis')
  static const RecruitmentCheckViewDtoBasisEnum legalBasis =
      _$recruitmentCheckViewDtoBasisEnum_legalBasis;

  static Serializer<RecruitmentCheckViewDtoBasisEnum> get serializer =>
      _$recruitmentCheckViewDtoBasisEnumSerializer;

  const RecruitmentCheckViewDtoBasisEnum._(String name) : super(name);

  static BuiltSet<RecruitmentCheckViewDtoBasisEnum> get values =>
      _$recruitmentCheckViewDtoBasisEnumValues;
  static RecruitmentCheckViewDtoBasisEnum valueOf(String name) =>
      _$recruitmentCheckViewDtoBasisEnumValueOf(name);
}

class RecruitmentCheckViewDtoDisputeStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const RecruitmentCheckViewDtoDisputeStateEnum none =
      _$recruitmentCheckViewDtoDisputeStateEnum_none;
  @BuiltValueEnumConst(wireName: r'open')
  static const RecruitmentCheckViewDtoDisputeStateEnum open =
      _$recruitmentCheckViewDtoDisputeStateEnum_open;
  @BuiltValueEnumConst(wireName: r'upheld')
  static const RecruitmentCheckViewDtoDisputeStateEnum upheld =
      _$recruitmentCheckViewDtoDisputeStateEnum_upheld;
  @BuiltValueEnumConst(wireName: r'resolved_allowed')
  static const RecruitmentCheckViewDtoDisputeStateEnum resolvedAllowed =
      _$recruitmentCheckViewDtoDisputeStateEnum_resolvedAllowed;

  static Serializer<RecruitmentCheckViewDtoDisputeStateEnum> get serializer =>
      _$recruitmentCheckViewDtoDisputeStateEnumSerializer;

  const RecruitmentCheckViewDtoDisputeStateEnum._(String name) : super(name);

  static BuiltSet<RecruitmentCheckViewDtoDisputeStateEnum> get values =>
      _$recruitmentCheckViewDtoDisputeStateEnumValues;
  static RecruitmentCheckViewDtoDisputeStateEnum valueOf(String name) =>
      _$recruitmentCheckViewDtoDisputeStateEnumValueOf(name);
}

class RecruitmentCheckViewDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'restricted')
  static const RecruitmentCheckViewDtoAudienceEnum restricted =
      _$recruitmentCheckViewDtoAudienceEnum_restricted;

  static Serializer<RecruitmentCheckViewDtoAudienceEnum> get serializer =>
      _$recruitmentCheckViewDtoAudienceEnumSerializer;

  const RecruitmentCheckViewDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<RecruitmentCheckViewDtoAudienceEnum> get values =>
      _$recruitmentCheckViewDtoAudienceEnumValues;
  static RecruitmentCheckViewDtoAudienceEnum valueOf(String name) =>
      _$recruitmentCheckViewDtoAudienceEnumValueOf(name);
}
