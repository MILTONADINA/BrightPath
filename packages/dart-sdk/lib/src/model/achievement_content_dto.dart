//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'achievement_content_dto.g.dart';

/// AchievementContentDto
///
/// Properties:
/// * [achievementType]
/// * [title]
/// * [description]
/// * [achievementDate]
/// * [academicYearId]
/// * [termId]
/// * [awardName]
/// * [competitionLevel]
/// * [position]
@BuiltValue()
abstract class AchievementContentDto
    implements Built<AchievementContentDto, AchievementContentDtoBuilder> {
  @BuiltValueField(wireName: r'achievement_type')
  String get achievementType;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'achievement_date')
  Date get achievementDate;

  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'award_name')
  String? get awardName;

  @BuiltValueField(wireName: r'competition_level')
  String? get competitionLevel;

  @BuiltValueField(wireName: r'position')
  String? get position;

  AchievementContentDto._();

  factory AchievementContentDto(
      [void updates(AchievementContentDtoBuilder b)]) = _$AchievementContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AchievementContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AchievementContentDto> get serializer =>
      _$AchievementContentDtoSerializer();
}

class _$AchievementContentDtoSerializer
    implements PrimitiveSerializer<AchievementContentDto> {
  @override
  final Iterable<Type> types = const [
    AchievementContentDto,
    _$AchievementContentDto
  ];

  @override
  final String wireName = r'AchievementContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AchievementContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'achievement_type';
    yield serializers.serialize(
      object.achievementType,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'achievement_date';
    yield serializers.serialize(
      object.achievementDate,
      specifiedType: const FullType(Date),
    );
    if (object.academicYearId != null) {
      yield r'academic_year_id';
      yield serializers.serialize(
        object.academicYearId,
        specifiedType: const FullType(String),
      );
    }
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    if (object.awardName != null) {
      yield r'award_name';
      yield serializers.serialize(
        object.awardName,
        specifiedType: const FullType(String),
      );
    }
    if (object.competitionLevel != null) {
      yield r'competition_level';
      yield serializers.serialize(
        object.competitionLevel,
        specifiedType: const FullType(String),
      );
    }
    if (object.position != null) {
      yield r'position';
      yield serializers.serialize(
        object.position,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AchievementContentDto object, {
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
    required AchievementContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'achievement_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.achievementType = valueDes;
          break;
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
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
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
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'term_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termId = valueDes;
          break;
        case r'award_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.awardName = valueDes;
          break;
        case r'competition_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.competitionLevel = valueDes;
          break;
        case r'position':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.position = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AchievementContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AchievementContentDtoBuilder();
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
