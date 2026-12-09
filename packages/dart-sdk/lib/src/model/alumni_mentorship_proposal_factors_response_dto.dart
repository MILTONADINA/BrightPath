//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_proposal_factors_response_dto.g.dart';

/// AlumniMentorshipProposalFactorsResponseDto
///
/// Properties:
/// * [programme]
/// * [industry]
/// * [availability]
@BuiltValue()
abstract class AlumniMentorshipProposalFactorsResponseDto
    implements
        Built<
          AlumniMentorshipProposalFactorsResponseDto,
          AlumniMentorshipProposalFactorsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'programme')
  AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum get programme;
  // enum programmeEnum {  MATCH,  NO_MATCH,  };

  @BuiltValueField(wireName: r'industry')
  AlumniMentorshipProposalFactorsResponseDtoIndustryEnum get industry;
  // enum industryEnum {  MATCH,  NO_MATCH,  };

  @BuiltValueField(wireName: r'availability')
  AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum get availability;
  // enum availabilityEnum {  STATED,  NOT_STATED,  };

  AlumniMentorshipProposalFactorsResponseDto._();

  factory AlumniMentorshipProposalFactorsResponseDto([
    void updates(AlumniMentorshipProposalFactorsResponseDtoBuilder b),
  ]) = _$AlumniMentorshipProposalFactorsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipProposalFactorsResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipProposalFactorsResponseDto>
  get serializer => _$AlumniMentorshipProposalFactorsResponseDtoSerializer();
}

class _$AlumniMentorshipProposalFactorsResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipProposalFactorsResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipProposalFactorsResponseDto,
    _$AlumniMentorshipProposalFactorsResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipProposalFactorsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipProposalFactorsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'programme';
    yield serializers.serialize(
      object.programme,
      specifiedType: const FullType(
        AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum,
      ),
    );
    yield r'industry';
    yield serializers.serialize(
      object.industry,
      specifiedType: const FullType(
        AlumniMentorshipProposalFactorsResponseDtoIndustryEnum,
      ),
    );
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType: const FullType(
        AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipProposalFactorsResponseDto object, {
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
    required AlumniMentorshipProposalFactorsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'programme':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum,
                    ),
                  )
                  as AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum;
          result.programme = valueDes;
          break;
        case r'industry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipProposalFactorsResponseDtoIndustryEnum,
                    ),
                  )
                  as AlumniMentorshipProposalFactorsResponseDtoIndustryEnum;
          result.industry = valueDes;
          break;
        case r'availability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum,
                    ),
                  )
                  as AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum;
          result.availability = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipProposalFactorsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipProposalFactorsResponseDtoBuilder();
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

class AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MATCH')
  static const AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum MATCH =
      _$alumniMentorshipProposalFactorsResponseDtoProgrammeEnum_MATCH;
  @BuiltValueEnumConst(wireName: r'NO_MATCH')
  static const AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum
  NO_MATCH = _$alumniMentorshipProposalFactorsResponseDtoProgrammeEnum_NO_MATCH;

  static Serializer<AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum>
  get serializer =>
      _$alumniMentorshipProposalFactorsResponseDtoProgrammeEnumSerializer;

  const AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum>
  get values => _$alumniMentorshipProposalFactorsResponseDtoProgrammeEnumValues;
  static AlumniMentorshipProposalFactorsResponseDtoProgrammeEnum valueOf(
    String name,
  ) => _$alumniMentorshipProposalFactorsResponseDtoProgrammeEnumValueOf(name);
}

class AlumniMentorshipProposalFactorsResponseDtoIndustryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MATCH')
  static const AlumniMentorshipProposalFactorsResponseDtoIndustryEnum MATCH =
      _$alumniMentorshipProposalFactorsResponseDtoIndustryEnum_MATCH;
  @BuiltValueEnumConst(wireName: r'NO_MATCH')
  static const AlumniMentorshipProposalFactorsResponseDtoIndustryEnum NO_MATCH =
      _$alumniMentorshipProposalFactorsResponseDtoIndustryEnum_NO_MATCH;

  static Serializer<AlumniMentorshipProposalFactorsResponseDtoIndustryEnum>
  get serializer =>
      _$alumniMentorshipProposalFactorsResponseDtoIndustryEnumSerializer;

  const AlumniMentorshipProposalFactorsResponseDtoIndustryEnum._(String name)
    : super(name);

  static BuiltSet<AlumniMentorshipProposalFactorsResponseDtoIndustryEnum>
  get values => _$alumniMentorshipProposalFactorsResponseDtoIndustryEnumValues;
  static AlumniMentorshipProposalFactorsResponseDtoIndustryEnum valueOf(
    String name,
  ) => _$alumniMentorshipProposalFactorsResponseDtoIndustryEnumValueOf(name);
}

class AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STATED')
  static const AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum
  STATED = _$alumniMentorshipProposalFactorsResponseDtoAvailabilityEnum_STATED;
  @BuiltValueEnumConst(wireName: r'NOT_STATED')
  static const AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum
  NOT_STATED =
      _$alumniMentorshipProposalFactorsResponseDtoAvailabilityEnum_NOT_STATED;

  static Serializer<AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum>
  get serializer =>
      _$alumniMentorshipProposalFactorsResponseDtoAvailabilityEnumSerializer;

  const AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum._(
    String name,
  ) : super(name);

  static BuiltSet<AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum>
  get values =>
      _$alumniMentorshipProposalFactorsResponseDtoAvailabilityEnumValues;
  static AlumniMentorshipProposalFactorsResponseDtoAvailabilityEnum valueOf(
    String name,
  ) =>
      _$alumniMentorshipProposalFactorsResponseDtoAvailabilityEnumValueOf(name);
}
