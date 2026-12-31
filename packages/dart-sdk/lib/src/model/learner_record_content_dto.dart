//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_record_content_dto.g.dart';

/// LearnerRecordContentDto
///
/// Properties:
/// * [title]
/// * [description]
/// * [achievementType] - Achievement only
/// * [achievementDate] - Achievement only
/// * [academicYearId]
/// * [termId]
/// * [awardName]
/// * [competitionLevel]
/// * [finishingPosition]
/// * [certificateType] - Certificate only
/// * [validUntil]
/// * [certificateNumber]
/// * [teamId] - Membership only
/// * [position]
/// * [jerseyNumber]
/// * [joinedDate]
@BuiltValue()
abstract class LearnerRecordContentDto
    implements Built<LearnerRecordContentDto, LearnerRecordContentDtoBuilder> {
  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Achievement only
  @BuiltValueField(wireName: r'achievement_type')
  String? get achievementType;

  /// Achievement only
  @BuiltValueField(wireName: r'achievement_date')
  Date? get achievementDate;

  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'award_name')
  String? get awardName;

  @BuiltValueField(wireName: r'competition_level')
  String? get competitionLevel;

  @BuiltValueField(wireName: r'finishing_position')
  String? get finishingPosition;

  /// Certificate only
  @BuiltValueField(wireName: r'certificate_type')
  String? get certificateType;

  @BuiltValueField(wireName: r'valid_until')
  Date? get validUntil;

  @BuiltValueField(wireName: r'certificate_number')
  String? get certificateNumber;

  /// Membership only
  @BuiltValueField(wireName: r'team_id')
  String? get teamId;

  @BuiltValueField(wireName: r'position')
  String? get position;

  @BuiltValueField(wireName: r'jersey_number')
  int? get jerseyNumber;

  @BuiltValueField(wireName: r'joined_date')
  Date? get joinedDate;

  LearnerRecordContentDto._();

  factory LearnerRecordContentDto(
          [void updates(LearnerRecordContentDtoBuilder b)]) =
      _$LearnerRecordContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerRecordContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRecordContentDto> get serializer =>
      _$LearnerRecordContentDtoSerializer();
}

class _$LearnerRecordContentDtoSerializer
    implements PrimitiveSerializer<LearnerRecordContentDto> {
  @override
  final Iterable<Type> types = const [
    LearnerRecordContentDto,
    _$LearnerRecordContentDto
  ];

  @override
  final String wireName = r'LearnerRecordContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRecordContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.achievementType != null) {
      yield r'achievement_type';
      yield serializers.serialize(
        object.achievementType,
        specifiedType: const FullType(String),
      );
    }
    if (object.achievementDate != null) {
      yield r'achievement_date';
      yield serializers.serialize(
        object.achievementDate,
        specifiedType: const FullType(Date),
      );
    }
    if (object.academicYearId != null) {
      yield r'academic_year_id';
      yield serializers.serialize(
        object.academicYearId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.awardName != null) {
      yield r'award_name';
      yield serializers.serialize(
        object.awardName,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.competitionLevel != null) {
      yield r'competition_level';
      yield serializers.serialize(
        object.competitionLevel,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.finishingPosition != null) {
      yield r'finishing_position';
      yield serializers.serialize(
        object.finishingPosition,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.certificateType != null) {
      yield r'certificate_type';
      yield serializers.serialize(
        object.certificateType,
        specifiedType: const FullType(String),
      );
    }
    if (object.validUntil != null) {
      yield r'valid_until';
      yield serializers.serialize(
        object.validUntil,
        specifiedType: const FullType.nullable(Date),
      );
    }
    if (object.certificateNumber != null) {
      yield r'certificate_number';
      yield serializers.serialize(
        object.certificateNumber,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.teamId != null) {
      yield r'team_id';
      yield serializers.serialize(
        object.teamId,
        specifiedType: const FullType(String),
      );
    }
    if (object.position != null) {
      yield r'position';
      yield serializers.serialize(
        object.position,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.jerseyNumber != null) {
      yield r'jersey_number';
      yield serializers.serialize(
        object.jerseyNumber,
        specifiedType: const FullType.nullable(int),
      );
    }
    if (object.joinedDate != null) {
      yield r'joined_date';
      yield serializers.serialize(
        object.joinedDate,
        specifiedType: const FullType.nullable(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerRecordContentDto object, {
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
    required LearnerRecordContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'achievement_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.achievementType = valueDes;
          break;
        case r'achievement_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.achievementDate = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.academicYearId = valueDes;
          break;
        case r'term_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.termId = valueDes;
          break;
        case r'award_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.awardName = valueDes;
          break;
        case r'competition_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.competitionLevel = valueDes;
          break;
        case r'finishing_position':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.finishingPosition = valueDes;
          break;
        case r'certificate_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.certificateType = valueDes;
          break;
        case r'valid_until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.validUntil = valueDes;
          break;
        case r'certificate_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.certificateNumber = valueDes;
          break;
        case r'team_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.teamId = valueDes;
          break;
        case r'position':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.position = valueDes;
          break;
        case r'jersey_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.jerseyNumber = valueDes;
          break;
        case r'joined_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.joinedDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerRecordContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerRecordContentDtoBuilder();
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
