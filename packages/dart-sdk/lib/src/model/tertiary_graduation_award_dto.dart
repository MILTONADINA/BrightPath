//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/tertiary_graduation_classification_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_award_dto.g.dart';

/// TertiaryGraduationAwardDto
///
/// Properties:
/// * [id]
/// * [learnerRef]
/// * [awardRef]
/// * [audience]
/// * [versionNo]
/// * [awardedOn]
/// * [awardedAt]
/// * [supersedesId]
/// * [supersededById] - The correcting award version, when one exists
/// * [classification]
@BuiltValue()
abstract class TertiaryGraduationAwardDto
    implements
        Built<TertiaryGraduationAwardDto, TertiaryGraduationAwardDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'award_ref')
  String get awardRef;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'awarded_on')
  Date get awardedOn;

  @BuiltValueField(wireName: r'awarded_at')
  DateTime get awardedAt;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  /// The correcting award version, when one exists
  @BuiltValueField(wireName: r'superseded_by_id')
  String? get supersededById;

  @BuiltValueField(wireName: r'classification')
  TertiaryGraduationClassificationDto? get classification;

  TertiaryGraduationAwardDto._();

  factory TertiaryGraduationAwardDto([
    void updates(TertiaryGraduationAwardDtoBuilder b),
  ]) = _$TertiaryGraduationAwardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationAwardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationAwardDto> get serializer =>
      _$TertiaryGraduationAwardDtoSerializer();
}

class _$TertiaryGraduationAwardDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationAwardDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationAwardDto,
    _$TertiaryGraduationAwardDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationAwardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationAwardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'award_ref';
    yield serializers.serialize(
      object.awardRef,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'awarded_on';
    yield serializers.serialize(
      object.awardedOn,
      specifiedType: const FullType(Date),
    );
    yield r'awarded_at';
    yield serializers.serialize(
      object.awardedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_by_id';
    yield object.supersededById == null
        ? null
        : serializers.serialize(
            object.supersededById,
            specifiedType: const FullType.nullable(String),
          );
    yield r'classification';
    yield object.classification == null
        ? null
        : serializers.serialize(
            object.classification,
            specifiedType: const FullType.nullable(
              TertiaryGraduationClassificationDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationAwardDto object, {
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
    required TertiaryGraduationAwardDtoBuilder result,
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
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'award_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardRef = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'awarded_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.awardedOn = valueDes;
          break;
        case r'awarded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.awardedAt = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'superseded_by_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededById = valueDes;
          break;
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryGraduationClassificationDto,
                    ),
                  )
                  as TertiaryGraduationClassificationDto?;
          if (valueDes == null) continue;
          result.classification.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationAwardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationAwardDtoBuilder();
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
